-- Garantizar acceso al helper RLS private.has_any_role para usuarios autenticados
-- y consultar public.profiles en technical_pre_enrollment_session_profile().
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.has_any_role(text[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.technical_pre_enrollment_session_profile()
RETURNS TABLE(user_id uuid, email text, full_name text, role text)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT p.id AS user_id,
         p.email::text,
         coalesce(nullif(trim(p.full_name), ''), p.email)::text AS full_name,
         p.role::text
  FROM public.profiles p
  WHERE p.id = (SELECT auth.uid())
    AND p.active = true;
$$;

GRANT EXECUTE ON FUNCTION public.technical_pre_enrollment_session_profile() TO authenticated;
