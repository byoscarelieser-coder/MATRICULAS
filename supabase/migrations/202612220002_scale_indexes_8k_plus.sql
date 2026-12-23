-- Índices aditivos de rendimiento para 8,000+ matrículas y 30+ usuarios concurrentes.
-- No altera datos, vistas, funciones ni políticas RLS existentes.
-- Regla aplicada: columnas de igualdad primero, rango/ordenamiento después e índices parciales.

create index if not exists enrollments_status_number_desc_idx
  on public.enrollments (status, enrollment_number desc);

create index if not exists enrollments_active_course_shift_idx
  on public.enrollments (specialty_course, shift_name)
  where status = 'ACTIVA';

create index if not exists enrollments_active_extra_quota_idx
  on public.enrollments (specialty_course, shift_name)
  where status = 'ACTIVA' and is_extra_quota = true;

create index if not exists enrollments_registered_by_status_idx
  on public.enrollments (registered_by, status);

create index if not exists enrollments_cancelled_at_desc_idx
  on public.enrollments (cancelled_at desc)
  where status = 'ANULADA';

create index if not exists audit_log_occurred_at_desc_idx
  on public.audit_log (occurred_at desc);

create index if not exists tech_pre_enrollments_status_created_idx
  on public.technical_pre_enrollments (status, created_at desc, id);
