-- Agrega el campo DÍAS DE CLASES (LUNES A VIERNES, L-M-V, M-J, SÁBADO, DOMINGO o manual)
-- a oferta académica, matrículas, RPCs atómicos y vista de consulta.
-- Se aplica después de 202612190002_ficha_matricula_2027.sql

alter table public.academic_offerings
  add column if not exists class_days text;

alter table public.enrollments
  add column if not exists class_days text;

comment on column public.academic_offerings.class_days is 'DÍAS DE CLASES (LUNES A VIERNES, L-M-V, M-J, SÁBADO, DOMINGO)';
comment on column public.enrollments.class_days is 'DÍAS DE CLASES (LUNES A VIERNES, L-M-V, M-J, SÁBADO, DOMINGO)';

-- ============================================================================
-- RPC ATÓMICO: REGISTRAR FICHA COMPLETA (INCLUYE class_days)
-- ============================================================================
create or replace function public.register_enrollment_sheet(
  p_student jsonb,
  p_enrollment jsonb
) returns public.enrollments
language plpgsql security definer set search_path = '' as $$
declare
  v_actor public.profiles;
  v_student_id uuid;
  v_identity text;
  v_offering_id uuid;
  v_offering record;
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
      identity_number,
      identification_type,
      first_name,
      second_name,
      last_name,
      second_last_name,
      birth_date,
      birth_place,
      nationality,
      sex,
      marital_status,
      ethnicity,
      language,
      disability_condition,
      home_department,
      home_municipality,
      district,
      community_neighborhood,
      residence_area,
      address,
      home_phone,
      phone,
      email,
      academic_level,
      profession_occupation,
      is_working,
      household_members_count,
      emergency_contact_name,
      emergency_contact_relationship,
      emergency_contact_phone,
      emergency_contact_address,
      created_by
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
    select
      o.id,
      o.training_type,
      o.modality,
      o.class_group,
      o.start_date,
      o.schedule_time,
      o.campus_classroom,
      o.scholarship_type,
      o.class_days,
      c.name as course_name,
      sh.name as shift_name,
      sec.name as sector_name
    into v_offering
    from public.academic_offerings o
    join public.courses c on c.id = o.course_id
    join public.areas a on a.id = c.area_id
    join public.sectors sec on sec.id = a.sector_id
    join public.shifts sh on sh.id = o.shift_id
    where o.id = v_offering_id and o.active = true;

    if v_offering.id is null then
      raise exception 'Active academic offering not found';
    end if;
  end if;

  v_specialty := coalesce(
    nullif(trim(coalesce(p_enrollment->>'specialty_course', '')), ''),
    v_offering.course_name
  );
  if v_offering_id is null and v_specialty is null then
    raise exception 'Debe seleccionar una oferta académica o indicar la especialidad / curso';
  end if;

  insert into public.enrollments (
    student_id,
    offering_id,
    enrollment_date,
    training_type,
    specialty_course,
    modality,
    shift_name,
    class_group,
    course_start_date,
    schedule_time,
    campus_classroom,
    scholarship_type,
    is_repeater,
    sector_name,
    class_days,
    documents_presented,
    enrollment_channel,
    management_status,
    attending_staff_name,
    followup_contact_phone,
    registered_by_email,
    observations,
    registered_by
  ) values (
    v_student_id,
    v_offering_id,
    coalesce(nullif(trim(coalesce(p_enrollment->>'enrollment_date', '')), '')::date, current_date),
    coalesce(nullif(trim(coalesce(p_enrollment->>'training_type', '')), ''), v_offering.training_type),
    v_specialty,
    coalesce(nullif(trim(coalesce(p_enrollment->>'modality', '')), ''), v_offering.modality, 'PRESENCIAL'),
    coalesce(nullif(trim(coalesce(p_enrollment->>'shift_name', '')), ''), v_offering.shift_name),
    coalesce(nullif(trim(coalesce(p_enrollment->>'class_group', '')), ''), v_offering.class_group),
    coalesce(nullif(trim(coalesce(p_enrollment->>'course_start_date', '')), '')::date, v_offering.start_date),
    coalesce(nullif(trim(coalesce(p_enrollment->>'schedule_time', '')), ''), v_offering.schedule_time),
    coalesce(
      nullif(trim(coalesce(p_enrollment->>'campus_classroom', '')), ''),
      v_offering.campus_classroom,
      'CENTRO CULTURAL Y POLITÉCNICO JOSÉ CORONEL URTECHO ¡NO VOLVERÁ EL PASADO!'
    ),
    coalesce(nullif(trim(coalesce(p_enrollment->>'scholarship_type', '')), ''), v_offering.scholarship_type, 'BECA NACIONAL'),
    coalesce((p_enrollment->>'is_repeater')::boolean, false),
    coalesce(nullif(trim(coalesce(p_enrollment->>'sector_name', '')), ''), v_offering.sector_name),
    coalesce(nullif(trim(coalesce(p_enrollment->>'class_days', '')), ''), v_offering.class_days),
    public.normalize_documents_presented(coalesce(p_enrollment->'documents_presented', '{}'::jsonb)),
    coalesce(nullif(trim(coalesce(p_enrollment->>'enrollment_channel', '')), ''), 'PRESENCIAL'),
    coalesce(nullif(trim(coalesce(p_enrollment->>'management_status', '')), ''), 'MATRICULADO'),
    coalesce(nullif(trim(coalesce(p_enrollment->>'attending_staff_name', '')), ''), v_actor.full_name),
    nullif(trim(coalesce(p_enrollment->>'followup_contact_phone', '')), ''),
    coalesce(nullif(trim(coalesce(p_enrollment->>'registered_by_email', '')), ''), v_actor.email),
    nullif(trim(coalesce(p_enrollment->>'observations', '')), ''),
    auth.uid()
  ) returning * into v_result;

  return v_result;
end $$;

-- ============================================================================
-- RPC ATÓMICO: EDITAR FICHA EXISTENTE (INCLUYE class_days)
-- ============================================================================
create or replace function public.update_enrollment_sheet(
  p_enrollment_id uuid,
  p_student jsonb,
  p_enrollment jsonb,
  p_reason text
) returns public.enrollments
language plpgsql security definer set search_path = '' as $$
declare
  v_existing public.enrollments;
  v_result public.enrollments;
  v_offering_id uuid;
begin
  if auth.uid() is null or not public.is_active_user()
     or public.current_role() not in ('SUPERADMINISTRADOR','ADMINISTRADOR','COLABORADOR') then
    raise exception 'Edit permission denied';
  end if;
  if length(trim(coalesce(p_reason, ''))) < 5 then
    raise exception 'An edit reason of at least 5 characters is required';
  end if;

  select * into v_existing
  from public.enrollments
  where id = p_enrollment_id and status = 'ACTIVA';

  if v_existing.id is null then
    raise exception 'Active enrollment not found';
  end if;

  if p_student is not null then
    update public.students
    set
      identity_number = coalesce(nullif(trim(coalesce(p_student->>'identity_number', '')), ''), identity_number),
      identification_type = coalesce(nullif(trim(coalesce(p_student->>'identification_type', '')), ''), identification_type),
      first_name = coalesce(nullif(trim(coalesce(p_student->>'first_name', '')), ''), first_name),
      second_name = nullif(trim(coalesce(p_student->>'second_name', '')), ''),
      last_name = coalesce(nullif(trim(coalesce(p_student->>'last_name', '')), ''), last_name),
      second_last_name = nullif(trim(coalesce(p_student->>'second_last_name', '')), ''),
      birth_date = nullif(trim(coalesce(p_student->>'birth_date', '')), '')::date,
      birth_place = nullif(trim(coalesce(p_student->>'birth_place', '')), ''),
      nationality = coalesce(nullif(trim(coalesce(p_student->>'nationality', '')), ''), nationality),
      sex = nullif(trim(coalesce(p_student->>'sex', '')), ''),
      marital_status = nullif(trim(coalesce(p_student->>'marital_status', '')), ''),
      ethnicity = nullif(trim(coalesce(p_student->>'ethnicity', '')), ''),
      language = coalesce(nullif(trim(coalesce(p_student->>'language', '')), ''), language),
      disability_condition = coalesce(nullif(trim(coalesce(p_student->>'disability_condition', '')), ''), disability_condition),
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
      profession_occupation = coalesce(nullif(trim(coalesce(p_student->>'profession_occupation', '')), ''), profession_occupation),
      is_working = coalesce((p_student->>'is_working')::boolean, false),
      household_members_count = nullif(trim(coalesce(p_student->>'household_members_count', '')), '')::integer,
      emergency_contact_name = nullif(trim(coalesce(p_student->>'emergency_contact_name', '')), ''),
      emergency_contact_relationship = nullif(trim(coalesce(p_student->>'emergency_contact_relationship', '')), ''),
      emergency_contact_phone = nullif(trim(coalesce(p_student->>'emergency_contact_phone', '')), ''),
      emergency_contact_address = nullif(trim(coalesce(p_student->>'emergency_contact_address', '')), '')
    where id = v_existing.student_id and active = true;
  end if;

  v_offering_id := nullif(trim(coalesce(p_enrollment->>'offering_id', '')), '')::uuid;
  if v_offering_id is not null and not exists(
    select 1 from public.academic_offerings where id = v_offering_id and active = true
  ) then
    raise exception 'Active academic offering not found';
  end if;

  update public.enrollments
  set
    offering_id = coalesce(v_offering_id, offering_id),
    enrollment_date = coalesce(nullif(trim(coalesce(p_enrollment->>'enrollment_date', '')), '')::date, enrollment_date),
    training_type = nullif(trim(coalesce(p_enrollment->>'training_type', '')), ''),
    specialty_course = coalesce(nullif(trim(coalesce(p_enrollment->>'specialty_course', '')), ''), specialty_course),
    modality = coalesce(nullif(trim(coalesce(p_enrollment->>'modality', '')), ''), modality),
    shift_name = nullif(trim(coalesce(p_enrollment->>'shift_name', '')), ''),
    class_group = nullif(trim(coalesce(p_enrollment->>'class_group', '')), ''),
    course_start_date = nullif(trim(coalesce(p_enrollment->>'course_start_date', '')), '')::date,
    schedule_time = nullif(trim(coalesce(p_enrollment->>'schedule_time', '')), ''),
    campus_classroom = coalesce(nullif(trim(coalesce(p_enrollment->>'campus_classroom', '')), ''), campus_classroom),
    scholarship_type = coalesce(nullif(trim(coalesce(p_enrollment->>'scholarship_type', '')), ''), scholarship_type),
    is_repeater = coalesce((p_enrollment->>'is_repeater')::boolean, false),
    sector_name = nullif(trim(coalesce(p_enrollment->>'sector_name', '')), ''),
    class_days = nullif(trim(coalesce(p_enrollment->>'class_days', '')), ''),
    documents_presented = public.normalize_documents_presented(coalesce(p_enrollment->'documents_presented', documents_presented)),
    enrollment_channel = coalesce(nullif(trim(coalesce(p_enrollment->>'enrollment_channel', '')), ''), enrollment_channel),
    management_status = coalesce(nullif(trim(coalesce(p_enrollment->>'management_status', '')), ''), management_status),
    attending_staff_name = coalesce(nullif(trim(coalesce(p_enrollment->>'attending_staff_name', '')), ''), attending_staff_name),
    followup_contact_phone = nullif(trim(coalesce(p_enrollment->>'followup_contact_phone', '')), ''),
    registered_by_email = coalesce(nullif(trim(coalesce(p_enrollment->>'registered_by_email', '')), ''), registered_by_email),
    observations = nullif(trim(coalesce(p_enrollment->>'observations', '')), ''),
    updated_at = now(),
    updated_by = auth.uid()
  where id = p_enrollment_id and status = 'ACTIVA'
  returning * into v_result;

  insert into public.audit_log(actor_id, operation, table_name, record_id, new_values, reason)
  values(auth.uid(), 'EDIT_REASON', 'enrollments', v_result.id::text, to_jsonb(v_result), trim(p_reason));

  return v_result;
end $$;

revoke all on function public.register_enrollment_sheet(jsonb, jsonb) from public, anon;
grant execute on function public.register_enrollment_sheet(jsonb, jsonb) to authenticated;
revoke all on function public.update_enrollment_sheet(uuid, jsonb, jsonb, text) from public, anon;
grant execute on function public.update_enrollment_sheet(uuid, jsonb, jsonb, text) to authenticated;

-- ============================================================================
-- VISTA DE LECTURA SEGURA: ANEXA class_days AL FINAL PARA COMPATIBILIDAD
-- ============================================================================
create or replace view public.enrollment_sheets_view
with (security_invoker = true) as
select
  e.id as enrollment_id,
  e.enrollment_number,
  e.enrollment_date,
  e.status,
  e.management_status,
  e.registered_at,
  e.updated_at,
  e.cancelled_at,
  e.cancellation_reason,
  -- Sección I y II: Estudiante
  s.id as student_id,
  s.first_name,
  s.second_name,
  s.last_name,
  s.second_last_name,
  s.identification_type,
  s.identity_number,
  s.birth_date,
  s.birth_place,
  s.nationality,
  s.sex,
  s.marital_status,
  s.ethnicity,
  s.language,
  s.disability_condition,
  s.home_department,
  s.home_municipality,
  s.district,
  s.community_neighborhood,
  s.residence_area,
  s.address,
  s.home_phone,
  s.phone,
  s.email,
  s.academic_level,
  s.profession_occupation,
  s.is_working,
  s.household_members_count,
  s.emergency_contact_name,
  s.emergency_contact_relationship,
  s.emergency_contact_phone,
  s.emergency_contact_address,
  -- Sección III: Evento a matricular
  e.offering_id,
  coalesce(e.training_type, o.training_type) as training_type,
  coalesce(e.specialty_course, c.name) as specialty_course,
  coalesce(e.modality, o.modality, 'PRESENCIAL') as modality,
  coalesce(e.shift_name, sh.name) as shift_name,
  coalesce(e.class_group, o.class_group) as class_group,
  coalesce(e.course_start_date, o.start_date) as course_start_date,
  coalesce(e.schedule_time, o.schedule_time) as schedule_time,
  coalesce(e.campus_classroom, o.campus_classroom) as campus_classroom,
  coalesce(e.scholarship_type, o.scholarship_type, 'BECA NACIONAL') as scholarship_type,
  e.is_repeater,
  coalesce(e.sector_name, sec.name) as sector_name,
  -- Sección IV: Documentos presentados
  e.documents_presented,
  -- Sección V: Gestión y seguimiento
  e.enrollment_channel,
  coalesce(e.attending_staff_name, p.full_name) as attending_staff_name,
  e.followup_contact_phone,
  coalesce(e.registered_by_email, p.email) as registered_by_email,
  -- Sección VI: Observaciones
  e.observations,
  -- Campo extendido: Días de clases (Sección III)
  coalesce(e.class_days, o.class_days) as class_days
from public.enrollments e
join public.students s on s.id = e.student_id
left join public.academic_offerings o on o.id = e.offering_id
left join public.courses c on c.id = o.course_id
left join public.areas a on a.id = c.area_id
left join public.sectors sec on sec.id = a.sector_id
left join public.shifts sh on sh.id = o.shift_id
left join public.profiles p on p.id = e.registered_by;

revoke all on public.enrollment_sheets_view from anon;
grant select on public.enrollment_sheets_view to authenticated;
