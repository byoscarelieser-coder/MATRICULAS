-- Esquema inicial del Sistema de Matrícula CLM 2027.
-- Aplicar en un proyecto Supabase de desarrollo revisado antes de producción.
create extension if not exists pgcrypto;

create type public.app_role as enum ('SUPERADMINISTRADOR','ADMINISTRADOR','COLABORADOR','AUDITOR');
create type public.enrollment_status as enum ('ACTIVA','ANULADA');

create function public.is_reserved_superadmin(p_email text) returns boolean
language sql immutable security definer set search_path = '' as $$
  select lower(trim(p_email)) in ('byoscarelieser@gmail.com','oscarelieser@gmail.com','oscarelieser.informatica.inatec@gmail.com')
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  email text not null unique,
  full_name text not null,
  role public.app_role not null default 'COLABORADOR',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function public.current_role() returns public.app_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = (select auth.uid()) and active = true
$$;
create function public.is_active_user() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles where id=(select auth.uid()) and active=true)
$$;
create function public.can_manage_academics() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.current_role() in ('SUPERADMINISTRADOR','ADMINISTRADOR')
$$;
revoke all on function public.current_role(),public.is_active_user(),public.can_manage_academics(),public.is_reserved_superadmin(text) from public,anon;
grant execute on function public.current_role(),public.is_active_user(),public.can_manage_academics(),public.is_reserved_superadmin(text) to authenticated;

create table public.academic_periods (
  id uuid primary key default gen_random_uuid(), name text not null unique,
  starts_on date, ends_on date, active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.sectors (
  id uuid primary key default gen_random_uuid(), name text not null unique,
  active boolean not null default true, created_at timestamptz not null default now()
);
create table public.areas (
  id uuid primary key default gen_random_uuid(), sector_id uuid not null references public.sectors(id) on delete restrict,
  name text not null, active boolean not null default true, unique(sector_id,name)
);
create table public.shifts (
  id uuid primary key default gen_random_uuid(), name text not null unique,
  active boolean not null default true
);
create table public.courses (
  id uuid primary key default gen_random_uuid(), area_id uuid not null references public.areas(id) on delete restrict,
  name text not null, active boolean not null default true, unique(area_id,name)
);
create table public.academic_offerings (
  id uuid primary key default gen_random_uuid(), period_id uuid not null references public.academic_periods(id) on delete restrict,
  course_id uuid not null references public.courses(id) on delete restrict,
  shift_id uuid not null references public.shifts(id) on delete restrict,
  capacity integer check (capacity is null or capacity >= 0), active boolean not null default true,
  created_at timestamptz not null default now(), unique(period_id,course_id,shift_id)
);

create table public.students (
  id uuid primary key default gen_random_uuid(), identity_number text unique,
  first_name text not null, last_name text not null, birth_date date,
  phone text, email text, address text, active boolean not null default true,
  created_at timestamptz not null default now(), created_by uuid not null default auth.uid() references public.profiles(id)
);
create function public.protect_student_identity() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op='UPDATE' and (new.id is distinct from old.id or new.created_by is distinct from old.created_by) then
    raise exception 'Student identity and creator are immutable';
  end if;
  return new;
end $$;
create trigger students_protect_identity before update on public.students for each row execute function public.protect_student_identity();
revoke all on function public.protect_student_identity() from public,anon,authenticated;
create sequence public.enrollment_number_seq;
create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  enrollment_number bigint not null unique default nextval('public.enrollment_number_seq'),
  student_id uuid not null references public.students(id) on delete restrict,
  offering_id uuid not null references public.academic_offerings(id) on delete restrict,
  status public.enrollment_status not null default 'ACTIVA',
  registered_at timestamptz not null default now(), registered_by uuid not null default auth.uid() references public.profiles(id),
  updated_at timestamptz not null default now(), updated_by uuid references public.profiles(id),
  cancelled_at timestamptz, cancelled_by uuid references public.profiles(id), cancellation_reason text,
  unique(student_id,offering_id),
  constraint cancellation_fields_consistent check ((status='ACTIVA' and cancelled_at is null and cancellation_reason is null) or (status='ANULADA' and cancelled_at is not null and length(trim(cancellation_reason)) >= 5))
);
create index enrollments_offering_idx on public.enrollments(offering_id);
create index enrollments_student_idx on public.enrollments(student_id);
create index enrollments_status_idx on public.enrollments(status);

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  operation text not null, table_name text not null, record_id text not null,
  old_values jsonb, new_values jsonb, reason text, outcome text not null default 'SUCCESS',
  occurred_at timestamptz not null default now()
);

create function public.protect_profile_changes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare actor_role public.app_role;
begin
  if auth.uid() is null then raise exception 'Authenticated actor required'; end if;
  select role into actor_role from public.profiles where id=auth.uid() and active=true;
  if actor_role is null then raise exception 'Active profile required'; end if;
  if tg_op='DELETE' then raise exception 'Profiles cannot be deleted'; end if;
  if new.id is distinct from old.id or new.email is distinct from old.email then raise exception 'Profile identity fields are immutable'; end if;
  if public.is_reserved_superadmin(old.email) and (new.role <> 'SUPERADMINISTRADOR' or new.email is distinct from old.email or new.active is distinct from old.active) then raise exception 'Reserved superadministrator account is protected'; end if;
  if public.is_reserved_superadmin(new.email) and (new.role <> 'SUPERADMINISTRADOR' or not new.active) then raise exception 'Reserved superadministrator identity must remain active and privileged'; end if;
  if old.role='SUPERADMINISTRADOR' and actor_role <> 'SUPERADMINISTRADOR' then raise exception 'Only a superadministrator can modify a superadministrator'; end if;
  if new.role='SUPERADMINISTRADOR' and actor_role <> 'SUPERADMINISTRADOR' then raise exception 'Only a superadministrator can assign that role'; end if;
  if actor_role='ADMINISTRADOR' and (old.role='SUPERADMINISTRADOR' or new.role='SUPERADMINISTRADOR' or new.role not in ('ADMINISTRADOR','COLABORADOR','AUDITOR')) then raise exception 'Role assignment not allowed'; end if;
  if actor_role not in ('SUPERADMINISTRADOR','ADMINISTRADOR') then raise exception 'User administration not allowed'; end if;
  if old.id=auth.uid() and (new.role is distinct from old.role or new.active is distinct from old.active) then raise exception 'Cannot elevate or deactivate own account'; end if;
  new.updated_at=now(); return new;
end $$;
create trigger profiles_protect before update or delete on public.profiles for each row execute function public.protect_profile_changes();

create function public.audit_row_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare oldj jsonb; newj jsonb; rid text; why text;
begin
  if tg_op <> 'INSERT' then oldj=to_jsonb(old); end if;
  if tg_op <> 'DELETE' then newj=to_jsonb(new); end if;
  rid=coalesce(newj->>'id',oldj->>'id',newj->>'enrollment_number',oldj->>'enrollment_number');
  why=coalesce(newj->>'cancellation_reason',oldj->>'cancellation_reason');
  insert into public.audit_log(actor_id,operation,table_name,record_id,old_values,new_values,reason)
  values(auth.uid(),tg_op,tg_table_name,rid,oldj,newj,why);
  return coalesce(new,old);
end $$;
revoke all on function public.audit_row_change() from public,anon,authenticated;
create trigger audit_students after insert or update or delete on public.students for each row execute function public.audit_row_change();
create trigger audit_enrollments after insert or update or delete on public.enrollments for each row execute function public.audit_row_change();
create trigger audit_profiles after insert or update or delete on public.profiles for each row execute function public.audit_row_change();

create function public.enroll_student(p_student_id uuid,p_offering_id uuid) returns public.enrollments
language plpgsql security definer set search_path = '' as $$
declare result public.enrollments;
begin
  if not public.is_active_user() or public.current_role() not in ('SUPERADMINISTRADOR','ADMINISTRADOR','COLABORADOR') then raise exception 'Enrollment permission denied'; end if;
  if not exists(select 1 from public.students where id=p_student_id and active=true) or not exists(select 1 from public.academic_offerings where id=p_offering_id and active=true) then raise exception 'Active student and offering are required'; end if;
  insert into public.enrollments(student_id,offering_id) values(p_student_id,p_offering_id) returning * into result;
  return result;
end $$;

create function public.cancel_enrollment(p_enrollment_id uuid,p_reason text) returns public.enrollments
language plpgsql security definer set search_path = '' as $$
declare result public.enrollments;
begin
  if not public.is_active_user() or public.current_role() not in ('SUPERADMINISTRADOR','ADMINISTRADOR','COLABORADOR') then raise exception 'Cancellation permission denied'; end if;
  if length(trim(coalesce(p_reason,''))) < 5 then raise exception 'A cancellation reason of at least 5 characters is required'; end if;
  perform set_config('app.cancel_enrollment','on',true);
  update public.enrollments set status='ANULADA', cancellation_reason=trim(p_reason), cancelled_at=now(), cancelled_by=auth.uid(), updated_at=now(), updated_by=auth.uid()
    where id=p_enrollment_id and status='ACTIVA' returning * into result;
  if result.id is null then raise exception 'Active enrollment not found'; end if;
  return result;
end $$;

create function public.protect_enrollment_update() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.is_active_user() then raise exception 'Active authenticated actor required'; end if;
  if new.status is distinct from old.status or new.cancelled_at is distinct from old.cancelled_at or new.cancelled_by is distinct from old.cancelled_by or new.cancellation_reason is distinct from old.cancellation_reason then
    if not (current_setting('app.cancel_enrollment',true)='on' and new.status='ANULADA' and old.status='ACTIVA') then raise exception 'Use cancel_enrollment to cancel an enrollment'; end if;
  end if;
  if new.enrollment_number is distinct from old.enrollment_number or new.registered_at is distinct from old.registered_at or new.registered_by is distinct from old.registered_by then raise exception 'Enrollment identity fields are immutable'; end if;
  return new;
end $$;
create trigger enrollment_protect_update before update on public.enrollments for each row execute function public.protect_enrollment_update();
revoke all on function public.protect_enrollment_update() from public,anon,authenticated;

create function public.update_enrollment(p_enrollment_id uuid,p_student_id uuid,p_offering_id uuid,p_reason text) returns public.enrollments
language plpgsql security definer set search_path = '' as $$
declare result public.enrollments;
begin
  if not public.is_active_user() or public.current_role() not in ('SUPERADMINISTRADOR','ADMINISTRADOR','COLABORADOR') then raise exception 'Edit permission denied'; end if;
  if length(trim(coalesce(p_reason,''))) < 5 then raise exception 'An edit reason of at least 5 characters is required'; end if;
  if not exists(select 1 from public.students where id=p_student_id and active=true) or not exists(select 1 from public.academic_offerings where id=p_offering_id and active=true) then raise exception 'Active student and offering are required'; end if;
  update public.enrollments set student_id=p_student_id,offering_id=p_offering_id,updated_at=now(),updated_by=auth.uid()
    where id=p_enrollment_id and status='ACTIVA' returning * into result;
  if result.id is null then raise exception 'Active enrollment not found'; end if;
  insert into public.audit_log(actor_id,operation,table_name,record_id,new_values,reason)
    values(auth.uid(),'EDIT_REASON','enrollments',result.id::text,to_jsonb(result),trim(p_reason));
  return result;
end $$;

alter table public.profiles enable row level security;
alter table public.academic_periods enable row level security;
alter table public.sectors enable row level security;
alter table public.areas enable row level security;
alter table public.shifts enable row level security;
alter table public.courses enable row level security;
alter table public.academic_offerings enable row level security;
alter table public.students enable row level security;
alter table public.enrollments enable row level security;
alter table public.audit_log enable row level security;

create policy profiles_read_self_or_admin on public.profiles for select to authenticated using (id=auth.uid() or public.current_role() in ('SUPERADMINISTRADOR','ADMINISTRADOR','AUDITOR'));
create policy profiles_admin_update on public.profiles for update to authenticated using (public.current_role() in ('SUPERADMINISTRADOR','ADMINISTRADOR')) with check (public.current_role() in ('SUPERADMINISTRADOR','ADMINISTRADOR'));
create policy profiles_admin_delete on public.profiles for delete to authenticated using (public.current_role()='SUPERADMINISTRADOR');
create policy catalog_read_active on public.academic_periods for select to authenticated using (public.is_active_user());
create policy catalog_insert on public.academic_periods for insert to authenticated with check (public.can_manage_academics());
create policy catalog_update on public.academic_periods for update to authenticated using (public.can_manage_academics()) with check (public.can_manage_academics());
create policy sectors_read on public.sectors for select to authenticated using (public.is_active_user());
create policy sectors_insert on public.sectors for insert to authenticated with check (public.can_manage_academics());
create policy sectors_update on public.sectors for update to authenticated using (public.can_manage_academics()) with check (public.can_manage_academics());
create policy areas_read on public.areas for select to authenticated using (public.is_active_user());
create policy areas_insert on public.areas for insert to authenticated with check (public.can_manage_academics());
create policy areas_update on public.areas for update to authenticated using (public.can_manage_academics()) with check (public.can_manage_academics());
create policy shifts_read on public.shifts for select to authenticated using (public.is_active_user());
create policy shifts_insert on public.shifts for insert to authenticated with check (public.can_manage_academics());
create policy shifts_update on public.shifts for update to authenticated using (public.can_manage_academics()) with check (public.can_manage_academics());
create policy courses_read on public.courses for select to authenticated using (public.is_active_user());
create policy courses_insert on public.courses for insert to authenticated with check (public.can_manage_academics());
create policy courses_update on public.courses for update to authenticated using (public.can_manage_academics()) with check (public.can_manage_academics());
create policy offerings_read on public.academic_offerings for select to authenticated using (public.is_active_user());
create policy offerings_insert on public.academic_offerings for insert to authenticated with check (public.can_manage_academics());
create policy offerings_update on public.academic_offerings for update to authenticated using (public.can_manage_academics()) with check (public.can_manage_academics());
create policy students_read on public.students for select to authenticated using (public.is_active_user());
create policy students_create on public.students for insert to authenticated with check (public.current_role() in ('SUPERADMINISTRADOR','ADMINISTRADOR','COLABORADOR') and created_by=auth.uid());
create policy students_update on public.students for update to authenticated using (public.current_role() in ('SUPERADMINISTRADOR','ADMINISTRADOR','COLABORADOR')) with check (public.current_role() in ('SUPERADMINISTRADOR','ADMINISTRADOR','COLABORADOR'));
create policy enrollment_read on public.enrollments for select to authenticated using (public.is_active_user());
create policy audit_read on public.audit_log for select to authenticated using (public.current_role() in ('SUPERADMINISTRADOR','ADMINISTRADOR','AUDITOR'));

revoke all on public.audit_log from anon, authenticated;
grant select on public.audit_log to authenticated;
revoke insert,delete on public.profiles from anon,authenticated;
revoke delete on public.students,public.enrollments,public.academic_periods,public.sectors,public.areas,public.shifts,public.courses,public.academic_offerings from anon,authenticated;
grant select,update on public.profiles to authenticated;
grant select,insert,update on public.students,public.academic_periods,public.sectors,public.areas,public.shifts,public.courses,public.academic_offerings to authenticated;
grant select on public.enrollments to authenticated;
grant usage,select on sequence public.enrollment_number_seq to authenticated;
grant execute on function public.enroll_student(uuid,uuid),public.cancel_enrollment(uuid,text),public.update_enrollment(uuid,uuid,uuid,text) to authenticated;
revoke execute on function public.enroll_student(uuid,uuid),public.cancel_enrollment(uuid,text),public.update_enrollment(uuid,uuid,uuid,text) from public,anon;
grant execute on function public.enroll_student(uuid,uuid),public.cancel_enrollment(uuid,text),public.update_enrollment(uuid,uuid,uuid,text) to authenticated;

-- No insertar usuarios privilegiados en el cliente. Bootstrap de los tres superadmins reservado a procedimiento seguro documentado.
