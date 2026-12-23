-- Solo SUPERADMINISTRADOR puede crear, asignar o modificar cuentas de ADMINISTRADOR.
-- Mantiene intacta la protección de cuentas reservadas y permite a un ADMINISTRADOR
-- actualizar su propio nombre (sin cambiar role ni active).

create or replace function public.protect_profile_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_role public.app_role;
begin
  if auth.uid() is null then
    raise exception 'Authenticated actor required';
  end if;

  select role into actor_role
  from public.profiles
  where id = auth.uid() and active = true;

  if actor_role is null then
    raise exception 'Active profile required';
  end if;

  if tg_op = 'DELETE' then
    raise exception 'Profiles cannot be deleted';
  end if;

  if new.id is distinct from old.id or new.email is distinct from old.email then
    raise exception 'Profile identity fields are immutable';
  end if;

  if public.is_reserved_superadmin(old.email) and (
    new.role <> 'SUPERADMINISTRADOR'
    or new.email is distinct from old.email
    or new.active is distinct from old.active
  ) then
    raise exception 'Reserved superadministrator account is protected';
  end if;

  if public.is_reserved_superadmin(new.email) and (
    new.role <> 'SUPERADMINISTRADOR' or not new.active
  ) then
    raise exception 'Reserved superadministrator identity must remain active and privileged';
  end if;

  if old.role = 'SUPERADMINISTRADOR' and actor_role <> 'SUPERADMINISTRADOR' then
    raise exception 'Only a superadministrator can modify a superadministrator';
  end if;

  if new.role = 'SUPERADMINISTRADOR' and actor_role <> 'SUPERADMINISTRADOR' then
    raise exception 'Only a superadministrator can assign that role';
  end if;

  if actor_role = 'ADMINISTRADOR' then
    if old.id = auth.uid() then
      if new.role is distinct from old.role or new.active is distinct from old.active then
        raise exception 'Cannot elevate or deactivate own account';
      end if;
    elsif old.role in ('SUPERADMINISTRADOR', 'ADMINISTRADOR')
       or new.role in ('SUPERADMINISTRADOR', 'ADMINISTRADOR')
       or new.role not in ('COLABORADOR', 'AUDITOR') then
      raise exception 'Only a superadministrator can create, assign, or modify administrator accounts';
    end if;
  end if;

  if actor_role not in ('SUPERADMINISTRADOR', 'ADMINISTRADOR') then
    raise exception 'User administration not allowed';
  end if;

  if old.id = auth.uid() and (
    new.role is distinct from old.role or new.active is distinct from old.active
  ) then
    raise exception 'Cannot elevate or deactivate own account';
  end if;

  new.updated_at = now();
  return new;
end
$$;
