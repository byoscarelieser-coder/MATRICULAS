-- ============================================================================
-- Respaldos institucionales con fecha/hora, reinicio en cero y restauración
-- Control exclusivo de SUPERADMINISTRADOR (vía Edge Function admin-system-reset)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.system_backups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope text NOT NULL CHECK (scope IN ('CLM', 'PREMATRICULA', 'AMBOS')),
  action_type text NOT NULL DEFAULT 'RESET_BACKUP' CHECK (action_type IN ('MANUAL_BACKUP', 'RESET_BACKUP')),
  reason text NOT NULL,
  clm_count integer NOT NULL DEFAULT 0,
  pre_count integer NOT NULL DEFAULT 0,
  payload jsonb NOT NULL,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_by_name text NOT NULL,
  created_by_email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  restored_at timestamptz,
  restored_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  restored_by_name text
);

ALTER TABLE public.system_backups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS system_backups_superadmin_select ON public.system_backups;
CREATE POLICY system_backups_superadmin_select
  ON public.system_backups
  FOR SELECT
  TO authenticated
  USING (public.current_role() = 'SUPERADMINISTRADOR' AND public.is_active_user());

GRANT SELECT ON public.system_backups TO authenticated;
GRANT ALL ON public.system_backups TO service_role;

CREATE OR REPLACE FUNCTION private.assign_technical_pre_enrollment_number()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
declare v_actor_name text;
begin
  if current_setting('app.restoring_backup', true) = '1' then
    return new;
  end if;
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
      new.previous_status := old.status;
      new.cancelled_at := now();
      new.cancelled_by := auth.uid();
      select coalesce(nullif(trim(up.full_name),''), au.email) into v_actor_name
      from auth.users au left join public.user_profiles up on up.user_id=au.id where au.id=auth.uid();
      new.cancelled_by_name := v_actor_name;
    elsif new.status not in ('PRE_MATRICULADO','CONFIRMADA','NO_CONTINUA') then
      raise exception 'Unsupported prematricula status transition';
    elsif length(trim(coalesce(new.last_change_reason,''))) < 5 then
      raise exception 'An edit reason of at least 5 characters is required';
    end if;
    new.updated_at := now();
    new.updated_by := auth.uid();
  end if;
  return new;
end
$function$;

CREATE OR REPLACE FUNCTION public.admin_reset_system_data(p_scope text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  v_clm_deleted integer := 0;
  v_students_deleted integer := 0;
  v_pre_deleted integer := 0;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' AND current_user NOT IN ('postgres', 'supabase_admin') THEN
    RAISE EXCEPTION 'Operation restricted to server service_role';
  END IF;

  IF p_scope IN ('CLM', 'AMBOS') THEN
    DELETE FROM public.enrollment_permissions;
    DELETE FROM public.enrollments;
    GET DIAGNOSTICS v_clm_deleted = ROW_COUNT;
    DELETE FROM public.students;
    GET DIAGNOSTICS v_students_deleted = ROW_COUNT;
    UPDATE public.active_sessions
       SET enrollment_code = NULL,
           mode = 'NUEVO',
           observation = 'Reiniciado a cero por Superadministrador';
    PERFORM setval('public.enrollment_number_seq', 1, false);
  END IF;

  IF p_scope IN ('PREMATRICULA', 'AMBOS') THEN
    DELETE FROM public.technical_pre_enrollment_audit;
    DELETE FROM public.technical_pre_enrollments;
    GET DIAGNOSTICS v_pre_deleted = ROW_COUNT;
    DELETE FROM private.technical_prematricula_sequences;
  END IF;

  RETURN jsonb_build_object(
    'clm_deleted', v_clm_deleted,
    'students_deleted', v_students_deleted,
    'pre_deleted', v_pre_deleted
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_reset_system_data(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_reset_system_data(text) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_restore_system_backup(p_scope text, p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  v_students_restored integer := 0;
  v_clm_restored integer := 0;
  v_pre_restored integer := 0;
  v_max_enr bigint;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' AND current_user NOT IN ('postgres', 'supabase_admin') THEN
    RAISE EXCEPTION 'Operation restricted to server service_role';
  END IF;

  PERFORM set_config('app.restoring_backup', '1', true);

  IF p_scope IN ('CLM', 'AMBOS') THEN
    IF jsonb_typeof(p_payload->'students') = 'array' AND jsonb_array_length(p_payload->'students') > 0 THEN
      INSERT INTO public.students
      SELECT * FROM jsonb_populate_recordset(NULL::public.students, p_payload->'students')
      ON CONFLICT (id) DO NOTHING;
      GET DIAGNOSTICS v_students_restored = ROW_COUNT;
    END IF;

    IF jsonb_typeof(p_payload->'enrollments') = 'array' AND jsonb_array_length(p_payload->'enrollments') > 0 THEN
      INSERT INTO public.enrollments
      SELECT * FROM jsonb_populate_recordset(NULL::public.enrollments, p_payload->'enrollments')
      ON CONFLICT (id) DO NOTHING;
      GET DIAGNOSTICS v_clm_restored = ROW_COUNT;
    END IF;

    SELECT MAX(enrollment_number) INTO v_max_enr FROM public.enrollments;
    IF v_max_enr IS NOT NULL AND v_max_enr > 0 THEN
      PERFORM setval('public.enrollment_number_seq', v_max_enr, true);
    ELSE
      PERFORM setval('public.enrollment_number_seq', 1, false);
    END IF;
  END IF;

  IF p_scope IN ('PREMATRICULA', 'AMBOS') THEN
    IF jsonb_typeof(p_payload->'technical_pre_enrollments') = 'array' AND jsonb_array_length(p_payload->'technical_pre_enrollments') > 0 THEN
      INSERT INTO public.technical_pre_enrollments
      SELECT * FROM jsonb_populate_recordset(NULL::public.technical_pre_enrollments, p_payload->'technical_pre_enrollments')
      ON CONFLICT (id) DO NOTHING;
      GET DIAGNOSTICS v_pre_restored = ROW_COUNT;
    END IF;

    DELETE FROM private.technical_prematricula_sequences;
    INSERT INTO private.technical_prematricula_sequences (academic_year, last_number)
    SELECT academic_year, MAX(sequence_number)
    FROM public.technical_pre_enrollments
    GROUP BY academic_year
    ON CONFLICT (academic_year) DO UPDATE
      SET last_number = GREATEST(private.technical_prematricula_sequences.last_number, EXCLUDED.last_number);
  END IF;

  RETURN jsonb_build_object(
    'students_restored', v_students_restored,
    'clm_restored', v_clm_restored,
    'pre_restored', v_pre_restored
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_restore_system_backup(text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_restore_system_backup(text, jsonb) TO service_role;
