-- Restablecimiento de fábrica del sistema (exclusivo service_role vía Edge Function admin-system-reset)
CREATE OR REPLACE FUNCTION public.admin_factory_reset_system(p_keep_actor_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_base jsonb;
  v_audit_deleted integer := 0;
  v_pre_audit_deleted integer := 0;
  v_sessions_deleted integer := 0;
  v_perms_deleted integer := 0;
BEGIN
  -- 1. Reiniciar matrículas CLM, estudiantes y prematrículas técnicas (y sus consecutivos)
  v_base := public.admin_reset_system_data('AMBOS');

  -- 2. Limpiar permisos de usuarios y matrículas (excepto del Superadministrador activo)
  IF to_regclass('public.enrollment_user_permissions') IS NOT NULL THEN
    DELETE FROM public.enrollment_user_permissions WHERE id IS NOT NULL;
  END IF;

  IF to_regclass('public.user_module_permissions') IS NOT NULL THEN
    DELETE FROM public.user_module_permissions WHERE user_id IS DISTINCT FROM p_keep_actor_id;
    GET DIAGNOSTICS v_perms_deleted = ROW_COUNT;
  END IF;

  -- 3. Limpiar sesiones activas de todos los usuarios
  IF to_regclass('public.active_sessions') IS NOT NULL THEN
    DELETE FROM public.active_sessions WHERE user_id IS NOT NULL;
    GET DIAGNOSTICS v_sessions_deleted = ROW_COUNT;
  END IF;

  -- 4. Limpiar bitácoras de auditoría (CLM y Prematrícula)
  IF to_regclass('public.technical_pre_enrollment_audit_logs') IS NOT NULL THEN
    DELETE FROM public.technical_pre_enrollment_audit_logs WHERE id IS NOT NULL;
    GET DIAGNOSTICS v_pre_audit_deleted = ROW_COUNT;
  END IF;

  IF to_regclass('public.audit_log') IS NOT NULL THEN
    DELETE FROM public.audit_log WHERE id IS NOT NULL;
    GET DIAGNOSTICS v_audit_deleted = ROW_COUNT;
  END IF;

  RETURN jsonb_build_object(
    'base_reset', v_base,
    'audit_deleted', v_audit_deleted,
    'pre_audit_deleted', v_pre_audit_deleted,
    'sessions_deleted', v_sessions_deleted,
    'perms_deleted', v_perms_deleted
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_factory_reset_system(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_factory_reset_system(uuid) TO service_role;
