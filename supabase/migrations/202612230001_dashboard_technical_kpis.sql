-- Indicadores técnicos agregados para el panel principal.
-- Cuenta solo registros activos del año académico actual y excluye anuladas/no continuas.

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
  v_technical_prematriculas integer := 0;
  v_technical_matriculas integer := 0;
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

  select
    count(*) filter (where t.status = 'PRE_MATRICULADO')::integer,
    count(*) filter (where t.status = 'CONFIRMADA')::integer
  into v_technical_prematriculas, v_technical_matriculas
  from public.technical_pre_enrollments t
  where t.academic_year = 2027;

  return jsonb_build_object(
    'unique_students', v_unique_students,
    'active_enrollments', v_active_enrollments,
    'regular_active', v_regular_active,
    'total_becas', v_total_becas,
    'active_courses', v_active_courses,
    'technical_prematriculas', v_technical_prematriculas,
    'technical_matriculas', v_technical_matriculas
  );
end;
$$;

revoke all on function public.get_dashboard_summary() from public, anon;
grant execute on function public.get_dashboard_summary() to authenticated;
