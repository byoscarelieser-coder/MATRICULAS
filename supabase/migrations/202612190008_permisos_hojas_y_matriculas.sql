-- Gestión granular de permisos por usuario (acceso a hojas y capacidades operativas)
-- y permisos especiales por matrícula (PERMISOS MATRÍCULA 2027).
-- Se aplica después de 202612190007_usuario_login.sql

create table if not exists public.user_permissions (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  email text not null,
  allowed_modules text[] not null default array['inicio', 'matriculas'],
  permissions_json jsonb not null default '{}'::jsonb,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

create table if not exists public.enrollment_permissions (
  id uuid primary key default gen_random_uuid(),
  enrollment_code text not null,
  authorized_user_id uuid references public.profiles(id) on delete cascade,
  authorized_email text not null,
  can_edit boolean not null default true,
  can_cancel boolean not null default false,
  granted_by uuid references public.profiles(id),
  reason text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists enrollment_permissions_code_idx
  on public.enrollment_permissions (enrollment_code, lower(authorized_email))
  where active = true;

alter table public.user_permissions enable row level security;
alter table public.enrollment_permissions enable row level security;

-- Lectura: el propio usuario o Admin / Superadmin / Auditor
drop policy if exists user_permissions_read on public.user_permissions;
create policy user_permissions_read
  on public.user_permissions
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or public.current_role() in ('SUPERADMINISTRADOR', 'ADMINISTRADOR', 'AUDITOR')
  );

-- Escritura: solo Superadmin o Admin (Admin nunca puede modificar cuentas Superadministrador)
drop policy if exists user_permissions_write on public.user_permissions;
create policy user_permissions_write
  on public.user_permissions
  for all
  to authenticated
  using (
    public.current_role() = 'SUPERADMINISTRADOR'
    or (
      public.current_role() = 'ADMINISTRADOR'
      and user_id <> (select auth.uid())
      and not exists (
        select 1 from public.profiles p
        where p.id = user_permissions.user_id
          and (p.role = 'SUPERADMINISTRADOR' or public.is_reserved_superadmin(p.email))
      )
    )
  )
  with check (
    public.current_role() = 'SUPERADMINISTRADOR'
    or (
      public.current_role() = 'ADMINISTRADOR'
      and user_id <> (select auth.uid())
      and not exists (
        select 1 from public.profiles p
        where p.id = user_permissions.user_id
          and (p.role = 'SUPERADMINISTRADOR' or public.is_reserved_superadmin(p.email))
      )
    )
  );

-- Permisos especiales por matrícula
drop policy if exists enrollment_permissions_read on public.enrollment_permissions;
create policy enrollment_permissions_read
  on public.enrollment_permissions
  for select
  to authenticated
  using (
    authorized_user_id = (select auth.uid())
    or public.current_role() in ('SUPERADMINISTRADOR', 'ADMINISTRADOR', 'AUDITOR')
  );

drop policy if exists enrollment_permissions_manage on public.enrollment_permissions;
create policy enrollment_permissions_manage
  on public.enrollment_permissions
  for all
  to authenticated
  using (public.current_role() in ('SUPERADMINISTRADOR', 'ADMINISTRADOR'))
  with check (public.current_role() in ('SUPERADMINISTRADOR', 'ADMINISTRADOR'));

revoke all on public.user_permissions from public, anon;
revoke all on public.enrollment_permissions from public, anon;
grant select, insert, update, delete on public.user_permissions to authenticated;
grant select, insert, update on public.enrollment_permissions to authenticated;
