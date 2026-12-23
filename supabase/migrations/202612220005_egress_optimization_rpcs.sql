-- RPCs agregadas de bajo consumo para reducir drásticamente Egress y Log Ingestion en Supabase.
-- Devuelven únicamente conteos agregados (sin datos personales). No modifican tablas ni RLS existentes.

create or replace function public.get_enrollment_quota_counts()
returns table (
  specialty_course text,
  shift_name text,
  sector_name text,
  regular_count integer,
  extra_count integer
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_active_user() then
    raise exception 'Authentication required';
  end if;

  return query
  select
    upper(trim(coalesce(e.specialty_course, c.name, ''))) as specialty_course,
    upper(trim(coalesce(e.shift_name, sh.name, ''))) as shift_name,
    upper(trim(coalesce(e.sector_name, sec.name, ''))) as sector_name,
    count(*) filter (where not coalesce(e.is_extra_quota, false))::integer as regular_count,
    count(*) filter (where coalesce(e.is_extra_quota, false))::integer as extra_count
  from public.enrollments e
  left join public.academic_offerings o on o.id = e.offering_id
  left join public.courses c on c.id = o.course_id
  left join public.areas a on a.id = c.area_id
  left join public.sectors sec on sec.id = a.sector_id
  left join public.shifts sh on sh.id = o.shift_id
  where e.status = 'ACTIVA'
  group by 1, 2, 3;
end;
$$;

revoke all on function public.get_enrollment_quota_counts() from public, anon;
grant execute on function public.get_enrollment_quota_counts() to authenticated;

create or replace function public.get_dashboard_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_unique_students integer := 0;
  v_active_enrollments integer := 0;
  v_regular_active integer := 0;
  v_total_becas integer := 0;
  v_active_courses integer := 0;
begin
  if auth.uid() is null or not public.is_active_user() then
    raise exception 'Authentication required';
  end if;

  select
    count(distinct e.student_id)::integer,
    count(*)::integer,
    count(*) filter (where not coalesce(e.is_extra_quota, false))::integer
  into v_unique_students, v_active_enrollments, v_regular_active
  from public.enrollments e
  where e.status = 'ACTIVA';

  select
    coalesce(sum(coalesce(c.becas, 0)), 0)::integer,
    count(*)::integer
  into v_total_becas, v_active_courses
  from public.clm_catalog_offerings c
  where c.active = true;

  return jsonb_build_object(
    'unique_students', v_unique_students,
    'active_enrollments', v_active_enrollments,
    'regular_active', v_regular_active,
    'total_becas', v_total_becas,
    'active_courses', v_active_courses
  );
end;
$$;

revoke all on function public.get_dashboard_summary() from public, anon;
grant execute on function public.get_dashboard_summary() to authenticated;
