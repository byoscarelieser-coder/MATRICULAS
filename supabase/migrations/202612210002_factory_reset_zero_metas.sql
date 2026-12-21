-- Ampliar Restablecimiento de Fábrica para dejar también en cero metas, becas y cupos adicionales del Dashboard de Cursos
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
  v_catalog_zeroed integer := 0;
BEGIN
  v_base := public.admin_reset_system_data('AMBOS');

  IF to_regclass('public.clm_catalog_offerings') IS NOT NULL THEN
    UPDATE public.clm_catalog_offerings
    SET
      meta_matutino = 0,
      meta_vespertino = 0,
      meta_sabatino = 0,
      meta_dominical = 0,
      meta_sab_matutino = 0,
      meta_sab_vespertino = 0,
      meta_sab_todo = 0,
      meta_dom_matutino = 0,
      meta_dom_vespertino = 0,
      meta_dom_todo = 0,
      extra_quota_limit = 0,
      becas = 0,
      updated_by = p_keep_actor_id,
      updated_at = now()
    WHERE id IS NOT NULL;
    GET DIAGNOSTICS v_catalog_zeroed = ROW_COUNT;
  END IF;

  IF to_regclass('public.course_shift_metas') IS NOT NULL THEN
    DELETE FROM public.course_shift_metas WHERE id IS NOT NULL;
  END IF;

  IF to_regclass('public.enrollment_user_permissions') IS NOT NULL THEN
    DELETE FROM public.enrollment_user_permissions WHERE id IS NOT NULL;
  END IF;

  IF to_regclass('public.user_module_permissions') IS NOT NULL THEN
    DELETE FROM public.user_module_permissions WHERE user_id IS DISTINCT FROM p_keep_actor_id;
    GET DIAGNOSTICS v_perms_deleted = ROW_COUNT;
  END IF;

  IF to_regclass('public.active_sessions') IS NOT NULL THEN
    DELETE FROM public.active_sessions WHERE user_id IS NOT NULL;
    GET DIAGNOSTICS v_sessions_deleted = ROW_COUNT;
  END IF;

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
    'catalog_zeroed', v_catalog_zeroed,
    'audit_deleted', v_audit_deleted,
    'pre_audit_deleted', v_pre_audit_deleted,
    'sessions_deleted', v_sessions_deleted,
    'perms_deleted', v_perms_deleted
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_factory_reset_system(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_factory_reset_system(uuid) TO service_role;
