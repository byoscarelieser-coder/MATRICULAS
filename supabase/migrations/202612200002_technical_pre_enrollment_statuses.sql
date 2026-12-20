-- Status lifecycle and full general-register fields for independent technical pre-enrollments.
alter table public.technical_pre_enrollments
  drop constraint if exists technical_pre_enrollments_status_check;
alter table public.technical_pre_enrollments
  add constraint technical_pre_enrollments_status_check
  check (status in ('PRE_MATRICULADO','CONFIRMADA','NO_CONTINUA','ANULADA'));

alter table public.technical_pre_enrollments
  drop constraint if exists technical_pre_enrollments_cancel_fields;
alter table public.technical_pre_enrollments
  add constraint technical_pre_enrollments_cancel_fields check (
    (status in ('PRE_MATRICULADO','CONFIRMADA','NO_CONTINUA') and cancelled_at is null and cancellation_reason is null and cancelled_by is null)
    or (status = 'ANULADA' and cancelled_at is not null and cancelled_by is not null and length(trim(coalesce(cancellation_reason,''))) >= 5)
  );

create or replace function private.assign_technical_pre_enrollment_number()
returns trigger language plpgsql security definer set search_path = '' as $$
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
      new.cancelled_at := now();
      new.cancelled_by := auth.uid();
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

comment on column public.technical_pre_enrollments.status is 'PRE_MATRICULADO (pending), CONFIRMADA, NO_CONTINUA, or ANULADA.';
