-- Control multiusuario real: SESIONES ACTIVAS 2027 (TTL 30 min + bloqueo lógico de matrícula en edición)
-- Se aplica después de 202612190003_class_days_field.sql

create table if not exists public.active_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  email text not null,
  full_name text not null,
  role public.app_role not null,
  sheet_code text not null,
  enrollment_code text,
  mode text not null default 'NUEVO',
  status text not null default 'ACTIVA' check (status in ('ACTIVA', 'EDITANDO', 'FINALIZADA', 'VENCIDA')),
  started_at timestamptz not null default now(),
  last_activity_at timestamptz not null default now(),
  observation text
);

create index if not exists active_sessions_code_idx
  on public.active_sessions(enrollment_code)
  where status in ('ACTIVA', 'EDITANDO') and enrollment_code is not null;

create index if not exists active_sessions_activity_idx
  on public.active_sessions(last_activity_at desc);

alter table public.active_sessions enable row level security;

drop policy if exists active_sessions_read on public.active_sessions;
create policy active_sessions_read
  on public.active_sessions
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or public.current_role() in ('SUPERADMINISTRADOR', 'ADMINISTRADOR', 'AUDITOR')
  );

drop policy if exists active_sessions_upsert_self on public.active_sessions;
create policy active_sessions_upsert_self
  on public.active_sessions
  for insert
  to authenticated
  with check (user_id = (select auth.uid()) and public.is_active_user());

drop policy if exists active_sessions_update_self_or_admin on public.active_sessions;
create policy active_sessions_update_self_or_admin
  on public.active_sessions
  for update
  to authenticated
  using (
    user_id = (select auth.uid())
    or public.current_role() in ('SUPERADMINISTRADOR', 'ADMINISTRADOR')
  )
  with check (
    user_id = (select auth.uid())
    or public.current_role() in ('SUPERADMINISTRADOR', 'ADMINISTRADOR')
  );

revoke all on public.active_sessions from public, anon;
grant select, insert, update on public.active_sessions to authenticated;

-- Limpieza automática de sesiones con más de 30 minutos sin actividad
create or replace function public.cleanup_expired_sessions()
returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  update public.active_sessions
  set status = 'VENCIDA',
      enrollment_code = null,
      observation = 'Liberada automáticamente por 30 minutos sin actividad'
  where status in ('ACTIVA', 'EDITANDO')
    and last_activity_at < now() - interval '30 minutes';
  get diagnostics v_count = row_count;
  return v_count;
end $$;

revoke all on function public.cleanup_expired_sessions() from public, anon;
grant execute on function public.cleanup_expired_sessions() to authenticated;

-- Registro seguro de fecha y hora de último acceso por usuario
alter table public.profiles
  add column if not exists last_sign_in_at timestamptz;

create or replace function public.protect_profile_changes() returns trigger
language plpgsql security definer set search_path = '' as $$
declare actor_role public.app_role;
begin
  if auth.uid() is null then raise exception 'Authenticated actor required'; end if;
  if tg_op = 'UPDATE'
     and current_setting('app.touch_last_access', true) = 'on'
     and old.id = auth.uid()
     and new.id = old.id
     and new.email = old.email
     and new.full_name = old.full_name
     and new.role = old.role
     and new.active = old.active then
    return new;
  end if;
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
  new.updated_at=now();
  return new;
end $$;

create or replace function public.record_user_last_access()
returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  v_now timestamptz := now();
begin
  if auth.uid() is null then
    raise exception 'Authenticated actor required';
  end if;
  perform set_config('app.touch_last_access', 'on', true);
  update public.profiles
  set last_sign_in_at = v_now
  where id = auth.uid() and active = true;
  return v_now;
end $$;

revoke all on function public.record_user_last_access() from public, anon;
grant execute on function public.record_user_last_access() to authenticated;

-- Habilitar Supabase Realtime para actualización en tiempo real de Reportes y Sesiones Activas
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'enrollments'
    ) then
      alter publication supabase_realtime add table public.enrollments;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'active_sessions'
    ) then
      alter publication supabase_realtime add table public.active_sessions;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'audit_log'
    ) then
      alter publication supabase_realtime add table public.audit_log;
    end if;
  end if;
end $$;
