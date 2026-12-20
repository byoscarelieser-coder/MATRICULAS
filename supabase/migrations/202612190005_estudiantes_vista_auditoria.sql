-- Extiende enrollment_sheets_view con los correos de auditoría de creación y actualización
-- (CREADO_POR_EMAIL y ACTUALIZADO_POR_EMAIL) para la Base de Datos de Estudiantes (56 columnas).
-- Se aplica después de 202612190004_sesiones_activas.sql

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
  coalesce(e.class_days, o.class_days) as class_days,
  -- Columnas de trazabilidad de creación y actualización (anexadas al final)
  coalesce(p.email, e.registered_by_email) as created_by_email,
  e.registered_at as created_at,
  coalesce(pu.email, p.email, e.registered_by_email) as updated_by_email
from public.enrollments e
join public.students s on s.id = e.student_id
left join public.academic_offerings o on o.id = e.offering_id
left join public.courses c on c.id = o.course_id
left join public.areas a on a.id = c.area_id
left join public.sectors sec on sec.id = a.sector_id
left join public.shifts sh on sh.id = o.shift_id
left join public.profiles p on p.id = e.registered_by
left join public.profiles pu on pu.id = e.updated_by;

revoke all on public.enrollment_sheets_view from anon;
grant select on public.enrollment_sheets_view to authenticated;
