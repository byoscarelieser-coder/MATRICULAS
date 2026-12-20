-- Adaptación del esquema para la Ficha Oficial de Matrículas 2027
-- Centro Cultural y Politécnico José Coronel Urtecho "¡No Volverá el Pasado!" - INATEC
-- Se aplica después de 202612190001_initial_schema.sql

-- ============================================================================
-- I. Y II. DATOS PERSONALES DEL ESTUDIANTE / PROTAGONISTA Y CONTACTO EMERGENCIA
-- ============================================================================
alter table public.students
  add column if not exists second_name text,
  add column if not exists second_last_name text,
  add column if not exists identification_type text not null default 'Cédula',
  add column if not exists birth_place text,
  add column if not exists nationality text not null default 'Nicaragüense',
  add column if not exists sex text,
  add column if not exists marital_status text,
  add column if not exists ethnicity text,
  add column if not exists language text not null default 'Español',
  add column if not exists disability_condition text not null default 'Ninguna',
  add column if not exists home_department text,
  add column if not exists home_municipality text,
  add column if not exists district text,
  add column if not exists community_neighborhood text,
  add column if not exists residence_area text,
  add column if not exists home_phone text,
  add column if not exists academic_level text,
  add column if not exists profession_occupation text not null default 'ESTUDIANTE',
  add column if not exists is_working boolean not null default false,
  add column if not exists household_members_count integer,
  add column if not exists emergency_contact_name text,
  add column if not exists emergency_contact_relationship text,
  add column if not exists emergency_contact_phone text,
  add column if not exists emergency_contact_address text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'students_household_members_positive'
      and conrelid = 'public.students'::regclass
  ) then
    alter table public.students
      add constraint students_household_members_positive
      check (household_members_count is null or household_members_count >= 1);
  end if;
end $$;

comment on column public.students.first_name is 'PRIMER NOMBRE';
comment on column public.students.second_name is 'SEGUNDO NOMBRE';
comment on column public.students.last_name is 'PRIMER APELLIDO';
comment on column public.students.second_last_name is 'SEGUNDO APELLIDO';
comment on column public.students.identification_type is 'TIPO DE IDENTIFICACIÓN (Cédula, Partida de Nacimiento, Pasaporte, etc.)';
comment on column public.students.identity_number is 'N.° DE CÉDULA / IDENTIFICACIÓN';
comment on column public.students.phone is 'TELÉFONO CELULAR';
comment on column public.students.home_phone is 'TELÉFONO DOMICILIO';
comment on column public.students.address is 'DIRECCIÓN DOMICILIAR';

-- ============================================================================
-- III. DATOS DEL EVENTO A MATRICULAR EN OFERTA ACADÉMICA (OFERTA CLM 2027)
-- ============================================================================
alter table public.academic_offerings
  add column if not exists training_type text,
  add column if not exists modality text not null default 'PRESENCIAL',
  add column if not exists class_group text,
  add column if not exists start_date date,
  add column if not exists schedule_time text,
  add column if not exists campus_classroom text not null default 'CENTRO CULTURAL Y POLITÉCNICO JOSÉ CORONEL URTECHO ¡NO VOLVERÁ EL PASADO!',
  add column if not exists scholarship_type text not null default 'BECA NACIONAL';

-- ============================================================================
-- III, IV, V Y VI. CAMPOS COMPLETOS EN MATRÍCULAS (FICHA MATRICULAS 2027)
-- ============================================================================
alter table public.enrollments
  alter column offering_id drop not null;

alter table public.enrollments
  add column if not exists enrollment_date date not null default current_date,
  add column if not exists training_type text,
  add column if not exists specialty_course text,
  add column if not exists modality text not null default 'PRESENCIAL',
  add column if not exists shift_name text,
  add column if not exists class_group text,
  add column if not exists course_start_date date,
  add column if not exists schedule_time text,
  add column if not exists campus_classroom text not null default 'CENTRO CULTURAL Y POLITÉCNICO JOSÉ CORONEL URTECHO ¡NO VOLVERÁ EL PASADO!',
  add column if not exists scholarship_type text not null default 'BECA NACIONAL',
  add column if not exists is_repeater boolean not null default false,
  add column if not exists sector_name text,
  add column if not exists documents_presented jsonb not null default jsonb_build_object(
    'cert_6to_grado', false,
    'cert_1er_anio', false,
    'cert_2do_anio', false,
    'cert_3er_anio', false,
    'cert_4to_anio', false,
    'cert_5to_anio', false,
    'diploma_primaria', false,
    'diploma_bachiller', false,
    'diploma_tecnico_profesional', false,
    'diploma_titulo_universitario', false,
    'fotocopia_cedula', false,
    'fotocopia_part_nac', false,
    'fotocopia_pasaporte', false,
    'fotocopia_fotografia_digital', false
  ),
  add column if not exists enrollment_channel text not null default 'PRESENCIAL',
  add column if not exists management_status text not null default 'MATRICULADO',
  add column if not exists attending_staff_name text,
  add column if not exists followup_contact_phone text,
  add column if not exists registered_by_email text,
  add column if not exists observations text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'enrollments_documents_is_object'
      and conrelid = 'public.enrollments'::regclass
  ) then
    alter table public.enrollments
      add constraint enrollments_documents_is_object
      check (jsonb_typeof(documents_presented) = 'object');
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'enrollments_offering_or_course_required'
      and conrelid = 'public.enrollments'::regclass
  ) then
    alter table public.enrollments
      add constraint enrollments_offering_or_course_required
      check (offering_id is not null or length(trim(coalesce(specialty_course, ''))) > 0);
  end if;
end $$;

create index if not exists enrollments_date_idx on public.enrollments(enrollment_date desc);
create index if not exists enrollments_management_status_idx on public.enrollments(management_status);
create index if not exists students_identity_idx on public.students(identity_number);

-- ============================================================================
-- ACTUALIZACIÓN DE ANULACIÓN PARA SINCRONIZAR ESTADO DE GESTIÓN
-- ============================================================================
create or replace function public.cancel_enrollment(p_enrollment_id uuid, p_reason text)
returns public.enrollments
language plpgsql security definer set search_path = '' as $$
declare
  result public.enrollments;
begin
  if not public.is_active_user() or public.current_role() not in ('SUPERADMINISTRADOR','ADMINISTRADOR','COLABORADOR') then
    raise exception 'Cancellation permission denied';
  end if;
  if length(trim(coalesce(p_reason,''))) < 5 then
    raise exception 'A cancellation reason of at least 5 characters is required';
  end if;
  perform set_config('app.cancel_enrollment','on',true);
  update public.enrollments
  set status = 'ANULADA',
      management_status = 'ANULADO',
      cancellation_reason = trim(p_reason),
      cancelled_at = now(),
      cancelled_by = auth.uid(),
      updated_at = now(),
      updated_by = auth.uid()
  where id = p_enrollment_id and status = 'ACTIVA'
  returning * into result;

  if result.id is null then
    raise exception 'Active enrollment not found';
  end if;
  return result;
end $$;

-- ============================================================================
-- FUNCIÓN AUXILIAR INTERNA PARA NORMALIZAR DOCUMENTOS PRESENTADOS
-- ============================================================================
create or replace function public.normalize_documents_presented(p_docs jsonb)
returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'cert_6to_grado', coalesce((p_docs->>'cert_6to_grado')::boolean, false),
    'cert_1er_anio', coalesce((p_docs->>'cert_1er_anio')::boolean, false),
    'cert_2do_anio', coalesce((p_docs->>'cert_2do_anio')::boolean, false),
    'cert_3er_anio', coalesce((p_docs->>'cert_3er_anio')::boolean, false),
    'cert_4to_anio', coalesce((p_docs->>'cert_4to_anio')::boolean, false),
    'cert_5to_anio', coalesce((p_docs->>'cert_5to_anio')::boolean, false),
    'diploma_primaria', coalesce((p_docs->>'diploma_primaria')::boolean, false),
    'diploma_bachiller', coalesce((p_docs->>'diploma_bachiller')::boolean, false),
    'diploma_tecnico_profesional', coalesce((p_docs->>'diploma_tecnico_profesional')::boolean, false),
    'diploma_titulo_universitario', coalesce((p_docs->>'diploma_titulo_universitario')::boolean, false),
    'fotocopia_cedula', coalesce((p_docs->>'fotocopia_cedula')::boolean, false),
    'fotocopia_part_nac', coalesce((p_docs->>'fotocopia_part_nac')::boolean, false),
    'fotocopia_pasaporte', coalesce((p_docs->>'fotocopia_pasaporte')::boolean, false),
    'fotocopia_fotografia_digital', coalesce((p_docs->>'fotocopia_fotografia_digital')::boolean, false)
  );
$$;
revoke all on function public.normalize_documents_presented(jsonb) from public, anon, authenticated;

-- ============================================================================
-- RPC ATÓMICO: REGISTRAR FICHA COMPLETA DE MATRÍCULA 2027
-- Crea o actualiza el estudiante (Secciones I y II) y registra la matrícula
-- completa (Encabezado + Secciones III, IV, V y VI) con auditoría automática.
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
-- RPC ATÓMICO: EDITAR FICHA DE MATRÍCULA EXISTENTE (CON MOTIVO OBLIGATORIO)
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
-- VISTA DE LECTURA SEGURA (SECURITY INVOKER) PARA CONSULTA E IMPRESIÓN DE FICHAS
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
  e.observations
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
