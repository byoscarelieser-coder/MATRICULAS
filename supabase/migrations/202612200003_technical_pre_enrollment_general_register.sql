alter table public.technical_pre_enrollments
  add column if not exists previous_status text,
  add column if not exists cancelled_by_name text;

alter table public.technical_pre_enrollments
  drop constraint if exists technical_pre_enrollments_previous_status_check;
alter table public.technical_pre_enrollments
  add constraint technical_pre_enrollments_previous_status_check
  check (previous_status is null or previous_status in ('PRE_MATRICULADO','CONFIRMADA','NO_CONTINUA'));

create or replace function private.assign_technical_pre_enrollment_number()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_actor_name text;
begin
  if not private.has_any_role(array['SUPERADMINISTRADOR','ADMINISTRADOR','COLABORADOR']::text[]) then
    raise exception 'Prematricula write permission denied';
  end if;
  if tg_op = 'INSERT' then
    insert into private.technical_prematricula_sequences(academic_year, last_number)
    values (new.academic_year, 1)
    on conflict (academic_year) do update
      set last_number = private.technical_prematricula_sequences.last_number + 1
    returning last_number into new.sequence_number;
    new.registered_by := coalesce(auth.uid(), new.registered_by);
    new.created_at := coalesce(new.created_at, now());
  else
    if new.academic_year is distinct from old.academic_year or new.sequence_number is distinct from old.sequence_number or new.registered_by is distinct from old.registered_by then
      raise exception 'Prematricula identity and number are immutable';
    end if;
    if old.status = 'ANULADA' then raise exception 'Anulled prematriculas cannot be edited'; end if;
    if new.status = 'ANULADA' then
      if length(trim(coalesce(new.cancellation_reason,''))) < 5 then raise exception 'Cancellation reason must contain at least 5 characters'; end if;
      new.previous_status := old.status;
      new.cancelled_at := now();
      new.cancelled_by := auth.uid();
      select coalesce(nullif(trim(up.full_name),''), au.email) into v_actor_name
      from auth.users au left join public.user_profiles up on up.user_id=au.id where au.id=auth.uid();
      new.cancelled_by_name := v_actor_name;
    elsif new.status not in ('PRE_MATRICULADO','CONFIRMADA','NO_CONTINUA') then
      raise exception 'Unsupported prematricula status transition';
    end if;
    if length(trim(coalesce(new.last_change_reason,''))) < 5 then
      raise exception 'An edit reason of at least 5 characters is required';
    end if;
    new.updated_at := now();
    new.updated_by := auth.uid();
  end if;
  return new;
end $$;
