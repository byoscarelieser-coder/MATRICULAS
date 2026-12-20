-- Soporte de nombre de usuario corto (ej. oscarelieser, amurillo) para acceso en Login y gestión de usuarios.
-- Se aplica después de 202612190006_meta_turno_bloqueo.sql

alter table public.profiles
  add column if not exists username text;

create unique index if not exists profiles_username_lower_unique
  on public.profiles (lower(username))
  where username is not null;

-- Asignar usuario corto por defecto al Superadministrador reservado si aún no tiene
update public.profiles
set username = 'oscarelieser'
where lower(email) = 'byoscarelieser@gmail.com'
  and (username is null or trim(username) = '');

-- Función segura para resolver el correo institucional a partir de un nombre de usuario en Login
create or replace function public.resolve_login_email(p_identifier text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clean text;
  v_email text;
begin
  v_clean := regexp_replace(lower(trim(coalesce(p_identifier, ''))), '^@+', '');
  if v_clean = '' then
    return null;
  end if;

  if position('@' in v_clean) > 0 then
    select email into v_email
    from public.profiles
    where lower(email) = v_clean and active = true
    limit 1;
    return v_email;
  end if;

  select email into v_email
  from public.profiles
  where lower(username) = v_clean and active = true
  limit 1;

  return v_email;
end $$;

revoke all on function public.resolve_login_email(text) from public;
grant execute on function public.resolve_login_email(text) to anon, authenticated;
