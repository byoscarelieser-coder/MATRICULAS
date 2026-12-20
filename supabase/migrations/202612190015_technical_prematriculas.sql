-- Prematrícula técnica: tablas, contador anual y auditoría aislados de CLM.
create table if not exists private.technical_prematricula_sequences (
  academic_year integer primary key check (academic_year between 2027 and 9999),
  last_number bigint not null default 0 check (last_number >= 0)
);

create table if not exists public.technical_pre_enrollments (
  id uuid primary key default gen_random_uuid(),
  academic_year integer not null check (academic_year between 2027 and 9999),
  sequence_number bigint,
  application_date date not null default current_date,
  first_name text not null,
  second_name text,
  last_name text not null,
  second_last_name text,
  identity_number text,
  birth_date date,
  nationality text,
  sex text,
  marital_status text,
  academic_level text,
  home_department text,
  home_municipality text,
  community_neighborhood text,
  residence_area text,
  address text,
  phone text,
  email text,
  disability_condition text,
  emergency_contact_name text,
  emergency_contact_relationship text,
  emergency_contact_phone text,
  emergency_contact_address text,
  training_type text not null default 'EDUCACIÓN TÉCNICA',
  specialty_course text not null,
  modality text,
  shift_name text,
  class_group text,
  tentative_start_date date,
  preferred_schedule text,
  campus_classroom text,
  documents_presented jsonb not null default '[]'::jsonb check (jsonb_typeof(documents_presented) = 'array'),
  enrollment_channel text not null default 'PRESENCIAL',
  status text not null default 'PRE_MATRICULADO' check (status in ('PRE_MATRICULADO','ANULADA')),
  attending_staff_name text,
  followup_contact_phone text,
  observations text,
  registered_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  last_change_reason text,
  cancelled_at timestamptz,
  cancelled_by uuid references auth.users(id),
  cancellation_reason text,
  constraint technical_pre_enrollments_number_unique unique (academic_year, sequence_number),
  constraint technical_pre_enrollments_required_text check (
    length(trim(first_name)) > 0 and length(trim(last_name)) > 0 and length(trim(specialty_course)) > 0
  ),
  constraint technical_pre_enrollments_cancel_fields check (
    (status = 'PRE_MATRICULADO' and cancelled_at is null and cancellation_reason is null and cancelled_by is null)
    or (status = 'ANULADA' and cancelled_at is not null and cancelled_by is not null and length(trim(coalesce(cancellation_reason,''))) >= 5)
  )
);

create table if not exists public.technical_pre_enrollment_audit (
  id bigint generated always as identity primary key,
  pre_enrollment_id uuid not null references public.technical_pre_enrollments(id) on delete restrict,
  academic_year integer not null,
  sequence_number bigint not null,
  operation text not null check (operation in ('CREATE','UPDATE','CANCEL')),
  actor_id uuid references auth.users(id) on delete set null,
  reason text,
  old_values jsonb,
  new_values jsonb not null,
  occurred_at timestamptz not null default now()
);

-- Safe bridge: returns only the caller's active role and name from the existing
-- private.user_roles / public.user_profiles model used by this Supabase project.
create or replace function public.technical_pre_enrollment_session_profile()
returns table (user_id uuid, email text, full_name text, role text)
language sql stable security invoker set search_path = '' as $$
  select ur.user_id, au.email,
         coalesce(nullif(trim(up.full_name), ''), au.email), ur.role
  from private.user_roles ur
  join auth.users au on au.id = ur.user_id
  left join public.user_profiles up on up.user_id = ur.user_id
  where ur.user_id = (select auth.uid()) and ur.is_active = true
$$;

create index if not exists technical_pre_enrollments_status_idx on public.technical_pre_enrollments(status, academic_year);
create index if not exists technical_pre_enrollments_identity_idx on public.technical_pre_enrollments(identity_number);
create index if not exists technical_pre_enrollment_audit_record_idx on public.technical_pre_enrollment_audit(pre_enrollment_id, occurred_at desc);
create index if not exists technical_pre_enrollments_registered_by_idx on public.technical_pre_enrollments(registered_by);
create index if not exists technical_pre_enrollments_updated_by_idx on public.technical_pre_enrollments(updated_by);
create index if not exists technical_pre_enrollments_cancelled_by_idx on public.technical_pre_enrollments(cancelled_by);
create index if not exists technical_pre_enrollment_audit_actor_idx on public.technical_pre_enrollment_audit(actor_id);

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
    elsif new.status is distinct from old.status then
      raise exception 'Unsupported prematricula status transition';
    end if;
    if new.status = 'PRE_MATRICULADO' and length(trim(coalesce(new.last_change_reason,''))) < 5 then
      raise exception 'An edit reason of at least 5 characters is required';
    end if;
    new.updated_at := now();
    new.updated_by := auth.uid();
  end if;
  return new;
end $$;

create or replace function private.audit_technical_pre_enrollment_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare op text; why text; old_json jsonb;
begin
  if tg_op = 'INSERT' then
    op := 'CREATE'; why := null; old_json := null;
  else
    op := case when new.status = 'ANULADA' and old.status <> 'ANULADA' then 'CANCEL' else 'UPDATE' end;
    why := case when op = 'CANCEL' then new.cancellation_reason else new.last_change_reason end;
    old_json := to_jsonb(old);
  end if;
  insert into public.technical_pre_enrollment_audit(pre_enrollment_id, academic_year, sequence_number, operation, actor_id, reason, old_values, new_values)
  values(new.id, new.academic_year, new.sequence_number, op, auth.uid(), nullif(trim(why),''), old_json, to_jsonb(new));
  return new;
end $$;

drop trigger if exists technical_pre_enrollment_before_write on public.technical_pre_enrollments;
create trigger technical_pre_enrollment_before_write before insert or update on public.technical_pre_enrollments
for each row execute function private.assign_technical_pre_enrollment_number();
drop trigger if exists technical_pre_enrollment_audit_after_write on public.technical_pre_enrollments;
create trigger technical_pre_enrollment_audit_after_write after insert or update on public.technical_pre_enrollments
for each row execute function private.audit_technical_pre_enrollment_change();

alter table public.technical_pre_enrollments enable row level security;
alter table public.technical_pre_enrollment_audit enable row level security;
alter table private.technical_prematricula_sequences enable row level security;

drop policy if exists technical_pre_enrollments_read on public.technical_pre_enrollments;
create policy technical_pre_enrollments_read on public.technical_pre_enrollments for select to authenticated
using (private.has_any_role(array['SUPERADMINISTRADOR','ADMINISTRADOR','COLABORADOR','AUDITOR']::text[]));
drop policy if exists technical_pre_enrollments_insert on public.technical_pre_enrollments;
create policy technical_pre_enrollments_insert on public.technical_pre_enrollments for insert to authenticated
with check (private.has_any_role(array['SUPERADMINISTRADOR','ADMINISTRADOR','COLABORADOR']::text[]));
drop policy if exists technical_pre_enrollments_update on public.technical_pre_enrollments;
create policy technical_pre_enrollments_update on public.technical_pre_enrollments for update to authenticated
using (private.has_any_role(array['SUPERADMINISTRADOR','ADMINISTRADOR','COLABORADOR']::text[]))
with check (private.has_any_role(array['SUPERADMINISTRADOR','ADMINISTRADOR','COLABORADOR']::text[]));
drop policy if exists technical_pre_enrollment_audit_read on public.technical_pre_enrollment_audit;
create policy technical_pre_enrollment_audit_read on public.technical_pre_enrollment_audit for select to authenticated
using (private.has_any_role(array['SUPERADMINISTRADOR','ADMINISTRADOR','AUDITOR']::text[]));

revoke all on private.technical_prematricula_sequences from anon, authenticated;
revoke all on public.technical_pre_enrollment_audit from anon, authenticated;
grant select, insert, update on public.technical_pre_enrollments to authenticated;
grant select on public.technical_pre_enrollment_audit to authenticated;
revoke delete on public.technical_pre_enrollments from anon, authenticated;
revoke all on function private.assign_technical_pre_enrollment_number(), private.audit_technical_pre_enrollment_change() from public, anon, authenticated;
revoke all on function public.technical_pre_enrollment_session_profile() from public, anon;
grant execute on function public.technical_pre_enrollment_session_profile() to authenticated;

comment on table public.technical_pre_enrollments is 'Independent technical-program pre-enrollment records; not linked to CLM enrollment tables.';
comment on table public.technical_pre_enrollment_audit is 'Immutable full snapshots and reasons for technical pre-enrollment changes and cancellations.';
