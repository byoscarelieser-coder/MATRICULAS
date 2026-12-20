-- Corregir error PL/pgSQL 'record "v_offering" is not assigned yet' cuando
-- offering_id es NULL (catálogo oficial clm_catalog_offerings) y persistir is_extra_quota.
CREATE OR REPLACE FUNCTION public.register_enrollment_sheet(p_student jsonb, p_enrollment jsonb)
RETURNS public.enrollments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
declare
  v_actor public.profiles;
  v_student_id uuid;
  v_identity text;
  v_offering_id uuid;
  v_off_course_name text := null;
  v_off_training_type text := null;
  v_off_modality text := null;
  v_off_shift_name text := null;
  v_off_class_group text := null;
  v_off_start_date date := null;
  v_off_schedule_time text := null;
  v_off_campus text := null;
  v_off_scholarship text := null;
  v_off_sector text := null;
  v_off_class_days text := null;
  v_first_name text;
  v_last_name text;
  v_specialty text;
  v_result public.enrollments;
begin
  if auth.uid() is null or not public.is_active_user()
     or public.current_role() not in ('SUPERADMINISTRADOR','ADMINISTRADOR','COLABORADOR') then
    raise exception 'Enrollment permission denied';
  end if;

  select * into v_actor from public.profiles where id = auth.uid() and active = true;

  v_first_name := nullif(trim(coalesce(p_student->>'first_name', '')), '');
  v_last_name := nullif(trim(coalesce(p_student->>'last_name', '')), '');
  if v_first_name is null or v_last_name is null then
    raise exception 'Primer nombre y primer apellido del estudiante son obligatorios';
  end if;

  v_identity := nullif(trim(coalesce(p_student->>'identity_number', '')), '');
  v_student_id := nullif(trim(coalesce(p_student->>'id', '')), '')::uuid;

  if v_student_id is null and v_identity is not null then
    select id into v_student_id
    from public.students
    where upper(trim(identity_number)) = upper(v_identity)
    limit 1;
  end if;

  if v_student_id is null then
    insert into public.students (
      identity_number, identification_type, first_name, second_name, last_name, second_last_name,
      birth_date, birth_place, nationality, sex, marital_status, ethnicity, language, disability_condition,
      home_department, home_municipality, district, community_neighborhood, residence_area, address,
      home_phone, phone, email, academic_level, profession_occupation, is_working, household_members_count,
      emergency_contact_name, emergency_contact_relationship, emergency_contact_phone, emergency_contact_address, created_by
    ) values (
      v_identity,
      coalesce(nullif(trim(p_student->>'identification_type'), ''), 'Cédula'),
      v_first_name,
      nullif(trim(coalesce(p_student->>'second_name', '')), ''),
      v_last_name,
      nullif(trim(coalesce(p_student->>'second_last_name', '')), ''),
      nullif(trim(coalesce(p_student->>'birth_date', '')), '')::date,
      nullif(trim(coalesce(p_student->>'birth_place', '')), ''),
      coalesce(nullif(trim(p_student->>'nationality'), ''), 'Nicaragüense'),
      nullif(trim(coalesce(p_student->>'sex', '')), ''),
      nullif(trim(coalesce(p_student->>'marital_status', '')), ''),
      nullif(trim(coalesce(p_student->>'ethnicity', '')), ''),
      coalesce(nullif(trim(p_student->>'language'), ''), 'Español'),
      coalesce(nullif(trim(p_student->>'disability_condition'), ''), 'Ninguna'),
      nullif(trim(coalesce(p_student->>'home_department', '')), ''),
      nullif(trim(coalesce(p_student->>'home_municipality', '')), ''),
      nullif(trim(coalesce(p_student->>'district', '')), ''),
      nullif(trim(coalesce(p_student->>'community_neighborhood', '')), ''),
      nullif(trim(coalesce(p_student->>'residence_area', '')), ''),
      nullif(trim(coalesce(p_student->>'address', '')), ''),
      nullif(trim(coalesce(p_student->>'home_phone', '')), ''),
      nullif(trim(coalesce(p_student->>'phone', '')), ''),
      nullif(trim(coalesce(p_student->>'email', '')), ''),
      nullif(trim(coalesce(p_student->>'academic_level', '')), ''),
      coalesce(nullif(trim(p_student->>'profession_occupation'), ''), 'ESTUDIANTE'),
      coalesce((p_student->>'is_working')::boolean, false),
      nullif(trim(coalesce(p_student->>'household_members_count', '')), '')::integer,
      nullif(trim(coalesce(p_student->>'emergency_contact_name', '')), ''),
      nullif(trim(coalesce(p_student->>'emergency_contact_relationship', '')), ''),
      nullif(trim(coalesce(p_student->>'emergency_contact_phone', '')), ''),
      nullif(trim(coalesce(p_student->>'emergency_contact_address', '')), ''),
      auth.uid()
    ) returning id into v_student_id;
  else
    update public.students
    set
      identity_number = coalesce(v_identity, identity_number),
      identification_type = coalesce(nullif(trim(p_student->>'identification_type'), ''), identification_type),
      first_name = v_first_name,
      second_name = nullif(trim(coalesce(p_student->>'second_name', '')), ''),
      last_name = v_last_name,
      second_last_name = nullif(trim(coalesce(p_student->>'second_last_name', '')), ''),
      birth_date = nullif(trim(coalesce(p_student->>'birth_date', '')), '')::date,
      birth_place = nullif(trim(coalesce(p_student->>'birth_place', '')), ''),
      nationality = coalesce(nullif(trim(p_student->>'nationality'), ''), nationality),
      sex = nullif(trim(coalesce(p_student->>'sex', '')), ''),
      marital_status = nullif(trim(coalesce(p_student->>'marital_status', '')), ''),
      ethnicity = nullif(trim(coalesce(p_student->>'ethnicity', '')), ''),
      language = coalesce(nullif(trim(p_student->>'language'), ''), language),
      disability_condition = coalesce(nullif(trim(p_student->>'disability_condition'), ''), disability_condition),
      home_department = nullif(trim(coalesce(p_student->>'home_department', '')), ''),
      home_municipality = nullif(trim(coalesce(p_student->>'home_municipality', '')), ''),
      district = nullif(trim(coalesce(p_student->>'district', '')), ''),
      community_neighborhood = nullif(trim(coalesce(p_student->>'community_neighborhood', '')), ''),
      residence_area = nullif(trim(coalesce(p_student->>'residence_area', '')), ''),
      address = nullif(trim(coalesce(p_student->>'address', '')), ''),
      home_phone = nullif(trim(coalesce(p_student->>'home_phone', '')), ''),
      phone = nullif(trim(coalesce(p_student->>'phone', '')), ''),
      email = nullif(trim(coalesce(p_student->>'email', '')), ''),
      academic_level = nullif(trim(coalesce(p_student->>'academic_level', '')), ''),
      profession_occupation = coalesce(nullif(trim(p_student->>'profession_occupation'), ''), profession_occupation),
      is_working = coalesce((p_student->>'is_working')::boolean, false),
      household_members_count = nullif(trim(coalesce(p_student->>'household_members_count', '')), '')::integer,
      emergency_contact_name = nullif(trim(coalesce(p_student->>'emergency_contact_name', '')), ''),
      emergency_contact_relationship = nullif(trim(coalesce(p_student->>'emergency_contact_relationship', '')), ''),
      emergency_contact_phone = nullif(trim(coalesce(p_student->>'emergency_contact_phone', '')), ''),
      emergency_contact_address = nullif(trim(coalesce(p_student->>'emergency_contact_address', '')), '')
    where id = v_student_id and active = true;

    if not found then
      raise exception 'Active student not found';
    end if;
  end if;

  v_offering_id := nullif(trim(coalesce(p_enrollment->>'offering_id', '')), '')::uuid;
  if v_offering_id is not null then
    select o.training_type, o.modality, o.class_group, o.start_date, o.schedule_time,
           o.campus_classroom, o.scholarship_type, o.class_days,
           c.name, sh.name, sec.name
    into v_off_training_type, v_off_modality, v_off_class_group, v_off_start_date, v_off_schedule_time,
         v_off_campus, v_off_scholarship, v_off_class_days,
         v_off_course_name, v_off_shift_name, v_off_sector
    from public.academic_offerings o
    join public.courses c on c.id = o.course_id
    join public.areas a on a.id = c.area_id
    join public.sectors sec on sec.id = a.sector_id
    join public.shifts sh on sh.id = o.shift_id
    where o.id = v_offering_id and o.active = true;

    if not found then
      raise exception 'Active academic offering not found';
    end if;
  end if;

  v_specialty := coalesce(nullif(trim(coalesce(p_enrollment->>'specialty_course', '')), ''), v_off_course_name);
  if v_offering_id is null and v_specialty is null then
    raise exception 'Debe seleccionar una oferta académica o indicar la especialidad / curso';
  end if;

  insert into public.enrollments (
    student_id, offering_id, enrollment_date, training_type, specialty_course, modality, shift_name,
    class_group, course_start_date, schedule_time, campus_classroom, scholarship_type, is_repeater,
    sector_name, class_days, documents_presented, enrollment_channel, management_status,
    attending_staff_name, followup_contact_phone, registered_by_email, observations, is_extra_quota, registered_by
  ) values (
    v_student_id, v_offering_id,
    coalesce(nullif(trim(coalesce(p_enrollment->>'enrollment_date', '')), '')::date, current_date),
    coalesce(nullif(trim(coalesce(p_enrollment->>'training_type', '')), ''), v_off_training_type),
    v_specialty,
    coalesce(nullif(trim(coalesce(p_enrollment->>'modality', '')), ''), v_off_modality, 'PRESENCIAL'),
    coalesce(nullif(trim(coalesce(p_enrollment->>'shift_name', '')), ''), v_off_shift_name),
    coalesce(nullif(trim(coalesce(p_enrollment->>'class_group', '')), ''), v_off_class_group),
    coalesce(nullif(trim(coalesce(p_enrollment->>'course_start_date', '')), '')::date, v_off_start_date),
    coalesce(nullif(trim(coalesce(p_enrollment->>'schedule_time', '')), ''), v_off_schedule_time),
    coalesce(nullif(trim(coalesce(p_enrollment->>'campus_classroom', '')), ''), v_off_campus, 'CENTRO CULTURAL Y POLITÉCNICO JOSÉ CORONEL URTECHO ¡NO VOLVERÁ EL PASADO!'),
    coalesce(nullif(trim(coalesce(p_enrollment->>'scholarship_type', '')), ''), v_off_scholarship, 'BECA NACIONAL'),
    coalesce((p_enrollment->>'is_repeater')::boolean, false),
    coalesce(nullif(trim(coalesce(p_enrollment->>'sector_name', '')), ''), v_off_sector),
    coalesce(nullif(trim(coalesce(p_enrollment->>'class_days', '')), ''), v_off_class_days),
    public.normalize_documents_presented(coalesce(p_enrollment->'documents_presented', '{}'::jsonb)),
    coalesce(nullif(trim(coalesce(p_enrollment->>'enrollment_channel', '')), ''), 'PRESENCIAL'),
    coalesce(nullif(trim(coalesce(p_enrollment->>'management_status', '')), ''), 'MATRICULADO'),
    coalesce(nullif(trim(coalesce(p_enrollment->>'attending_staff_name', '')), ''), v_actor.full_name),
    nullif(trim(coalesce(p_enrollment->>'followup_contact_phone', '')), ''),
    coalesce(nullif(trim(coalesce(p_enrollment->>'registered_by_email', '')), ''), v_actor.email),
    nullif(trim(coalesce(p_enrollment->>'observations', '')), ''),
    coalesce((p_enrollment->>'is_extra_quota')::boolean, false),
    auth.uid()
  ) returning * into v_result;

  return v_result;
end
$function$;
