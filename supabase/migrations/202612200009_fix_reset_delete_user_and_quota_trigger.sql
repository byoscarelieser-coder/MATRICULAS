-- ============================================================================
-- MATRÍCULAS CLM 2027 — AUDITORÍA E2E: CORRECCIONES CRÍTICAS DE BD
-- 1) pg_safeupdate: agregar WHERE explícito en admin_reset_system_data y
--    admin_restore_system_backup.
-- 2) enforce_course_shift_quota: reemplazar variable `record` sin asignar por
--    variables escalares y respetar app.restoring_backup.
-- 3) admin_cleanup_user_before_delete: limpieza atómica de user_profiles,
--    private.user_roles, permisos y profiles antes de borrar de auth.users.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.enforce_course_shift_quota()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
declare
  v_offering_id uuid := null;
  v_capacity integer := null;
  v_course_name text := null;
  v_shift_name text := null;
  v_sector_name text := null;
  v_regular integer := 0;
  v_extra integer := 0;
  v_extra_limit integer := 5;
  v_course_norm text;
  v_shift_norm text;
  v_sector_upper text;
  v_notice text := 'CUPO ADICIONAL (FUERA DE SISTEMA): Usted se encuentra matriculado(a) en cupo adicional fuera de sistema; no obstante, deberá presentarse puntualmente a clases desde la fecha de inicio para conservar su cupo asignado.';
begin
  if coalesce(current_setting('app.restoring_backup', true), '') = '1' then
    return new;
  end if;

  if new.status <> 'ACTIVA' then
    return new;
  end if;

  if tg_op = 'UPDATE'
     and old.status = 'ACTIVA'
     and old.offering_id is not distinct from new.offering_id
     and upper(trim(coalesce(old.specialty_course, ''))) = upper(trim(coalesce(new.specialty_course, '')))
     and upper(trim(coalesce(old.shift_name, ''))) = upper(trim(coalesce(new.shift_name, ''))) then
    return new;
  end if;

  v_course_norm := upper(trim(coalesce(new.specialty_course, '')));
  v_shift_norm := upper(trim(coalesce(new.shift_name, '')));

  if new.offering_id is not null then
    select o.id, o.capacity, c.name, sh.name, sec.name
    into v_offering_id, v_capacity, v_course_name, v_shift_name, v_sector_name
    from public.academic_offerings o
    join public.courses c on c.id = o.course_id
    join public.areas a on a.id = c.area_id
    join public.sectors sec on sec.id = a.sector_id
    join public.shifts sh on sh.id = o.shift_id
    where o.id = new.offering_id
    for update of o;
  elsif v_course_norm <> '' and v_shift_norm <> '' then
    select o.id, o.capacity, c.name, sh.name, sec.name
    into v_offering_id, v_capacity, v_course_name, v_shift_name, v_sector_name
    from public.academic_offerings o
    join public.courses c on c.id = o.course_id
    join public.areas a on a.id = c.area_id
    join public.sectors sec on sec.id = a.sector_id
    join public.shifts sh on sh.id = o.shift_id
    where o.active = true
      and upper(trim(c.name)) = v_course_norm
      and (
        upper(trim(sh.name)) = v_shift_norm
        or (v_shift_norm like '%SABAD%' and upper(trim(sh.name)) like '%SABAD%')
        or (v_shift_norm like '%DOMING%' and upper(trim(sh.name)) like '%DOMING%')
      )
    limit 1
    for update of o;
  end if;

  if v_offering_id is not null and coalesce(v_capacity, 0) > 0 then
    v_sector_upper := upper(coalesce(new.sector_name, v_sector_name, ''));
    v_extra_limit := case when v_sector_upper like '%ARTE%' or v_sector_upper like '%CULTUR%' then 3 else 5 end;

    select
      count(*) filter (where not coalesce(e.is_extra_quota, false))::integer,
      count(*) filter (where coalesce(e.is_extra_quota, false))::integer
    into v_regular, v_extra
    from public.enrollments e
    where e.status = 'ACTIVA'
      and e.id is distinct from new.id
      and (
        e.offering_id = v_offering_id
        or (
          upper(trim(coalesce(e.specialty_course, ''))) = upper(trim(v_course_name))
          and (
            upper(trim(coalesce(e.shift_name, ''))) = upper(trim(v_shift_name))
            or (upper(trim(v_shift_name)) like '%SABAD%' and upper(trim(coalesce(e.shift_name, ''))) like '%SABAD%')
            or (upper(trim(v_shift_name)) like '%DOMING%' and upper(trim(coalesce(e.shift_name, ''))) like '%DOMING%')
          )
        )
      );

    if v_regular >= v_capacity then
      if v_extra < v_extra_limit then
        new.is_extra_quota := true;
        if position('CUPO ADICIONAL (FUERA DE SISTEMA)' in coalesce(new.observations, '')) = 0 then
          new.observations := case
            when length(trim(coalesce(new.observations, ''))) > 0 then v_notice || E'\n' || trim(new.observations)
            else v_notice
          end;
        end if;
      else
        raise exception 'META Y CUPOS ADICIONALES AGOTADOS: El curso "%" en el turno "%" ya completó su meta (%/% ) y sus % cupos adicionales (%/%). No se podrá matricular más en este curso y turno.',
          v_course_name, v_shift_name, v_regular, v_capacity, v_extra_limit, v_extra, v_extra_limit;
      end if;
    else
      new.is_extra_quota := false;
    end if;
  end if;

  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.admin_reset_system_data(p_scope text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'private'
AS $function$
DECLARE
  v_clm_deleted integer := 0;
  v_students_deleted integer := 0;
  v_pre_deleted integer := 0;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role'
     AND current_user NOT IN ('postgres', 'supabase_admin') THEN
    RAISE EXCEPTION 'Operation restricted to server service_role';
  END IF;

  IF p_scope IN ('CLM', 'AMBOS') THEN
    DELETE FROM public.enrollment_permissions WHERE id IS NOT NULL;
    DELETE FROM public.enrollments WHERE id IS NOT NULL;
    GET DIAGNOSTICS v_clm_deleted = ROW_COUNT;
    DELETE FROM public.students WHERE id IS NOT NULL;
    GET DIAGNOSTICS v_students_deleted = ROW_COUNT;
    UPDATE public.active_sessions
       SET enrollment_code = NULL,
           mode = 'NUEVO',
           observation = 'Reiniciado a cero por Superadministrador'
     WHERE user_id IS NOT NULL;
    PERFORM setval('public.enrollment_number_seq', 1, false);
  END IF;

  IF p_scope IN ('PREMATRICULA', 'AMBOS') THEN
    DELETE FROM public.technical_pre_enrollment_audit WHERE id IS NOT NULL;
    DELETE FROM public.technical_pre_enrollments WHERE id IS NOT NULL;
    GET DIAGNOSTICS v_pre_deleted = ROW_COUNT;
    DELETE FROM private.technical_prematricula_sequences WHERE academic_year IS NOT NULL;
  END IF;

  RETURN jsonb_build_object(
    'clm_deleted', v_clm_deleted,
    'students_deleted', v_students_deleted,
    'pre_deleted', v_pre_deleted
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_restore_system_backup(p_scope text, p_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'private'
AS $function$
DECLARE
  v_students_restored integer := 0;
  v_clm_restored integer := 0;
  v_pre_restored integer := 0;
  v_max_enr bigint;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role'
     AND current_user NOT IN ('postgres', 'supabase_admin') THEN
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

    DELETE FROM private.technical_prematricula_sequences WHERE academic_year IS NOT NULL;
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
$function$;

CREATE OR REPLACE FUNCTION public.admin_cleanup_user_before_delete(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'private'
AS $function$
DECLARE
  v_has_history boolean := false;
BEGIN
  IF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role'
     AND current_user NOT IN ('postgres', 'supabase_admin') THEN
    RAISE EXCEPTION 'Operation restricted to server service_role';
  END IF;

  SELECT (
    EXISTS (SELECT 1 FROM public.enrollments WHERE registered_by = p_user_id OR updated_by = p_user_id OR cancelled_by = p_user_id)
    OR EXISTS (SELECT 1 FROM public.students WHERE created_by = p_user_id)
    OR EXISTS (SELECT 1 FROM public.technical_pre_enrollments WHERE registered_by = p_user_id OR updated_by = p_user_id OR cancelled_by = p_user_id)
  ) INTO v_has_history;

  IF v_has_history THEN
    RAISE EXCEPTION 'HAS_HISTORICAL_RECORDS';
  END IF;

  UPDATE public.user_permissions SET updated_by = NULL WHERE updated_by = p_user_id;
  UPDATE public.enrollment_permissions SET granted_by = NULL WHERE granted_by = p_user_id;
  UPDATE public.clm_catalog_offerings SET updated_by = NULL WHERE updated_by = p_user_id;

  DELETE FROM public.active_sessions WHERE user_id = p_user_id;
  DELETE FROM public.user_permissions WHERE user_id = p_user_id;
  DELETE FROM public.enrollment_permissions WHERE authorized_user_id = p_user_id;
  DELETE FROM private.user_roles WHERE user_id = p_user_id;
  DELETE FROM public.user_profiles WHERE user_id = p_user_id;
  DELETE FROM public.profiles WHERE id = p_user_id;

  RETURN jsonb_build_object('ok', true);
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_cleanup_user_before_delete(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_cleanup_user_before_delete(uuid) TO service_role;
