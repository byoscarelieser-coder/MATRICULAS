-- Indicadores técnicos agregados para el panel principal.
-- Cuenta solo registros activos del año académico actual y excluye anuladas/no continuas.

create table if not exists public.technical_offer_catalog (
  academic_year integer not null check (academic_year between 2027 and 9999),
  id text not null,
  tipo text not null,
  sector text not null,
  curso text not null,
  meta_matutino integer not null default 0 check (meta_matutino >= 0),
  meta_vespertino integer not null default 0 check (meta_vespertino >= 0),
  meta_sabado integer not null default 0 check (meta_sabado >= 0),
  meta_domingo integer not null default 0 check (meta_domingo >= 0),
  extra_limit integer not null default 5 check (extra_limit >= 0),
  turno text not null default 'TODOS LOS TURNOS',
  dias text not null default 'SEGÚN TURNO',
  fecha_inicio text not null default 'SEGÚN TURNO',
  horario text not null default 'SEGÚN TURNO',
  ubicacion text not null default '',
  active boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (academic_year, id)
);

alter table public.technical_offer_catalog enable row level security;

drop policy if exists technical_offer_catalog_read on public.technical_offer_catalog;
create policy technical_offer_catalog_read on public.technical_offer_catalog
  for select to authenticated
  using (private.has_any_role(array['SUPERADMINISTRADOR','ADMINISTRADOR','COLABORADOR','AUDITOR']::text[]));

drop policy if exists technical_offer_catalog_manage on public.technical_offer_catalog;
create policy technical_offer_catalog_manage on public.technical_offer_catalog
  for all to authenticated
  using (private.has_any_role(array['SUPERADMINISTRADOR','ADMINISTRADOR']::text[]))
  with check (private.has_any_role(array['SUPERADMINISTRADOR','ADMINISTRADOR']::text[]));

revoke all on public.technical_offer_catalog from anon, authenticated;
grant select on public.technical_offer_catalog to authenticated;
grant insert, update, delete on public.technical_offer_catalog to authenticated;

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
  v_technical_occupancy integer := 0;
  v_technical_meta integer := 0;
  v_technical_available integer := 0;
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
    count(*) filter (where t.status = 'CONFIRMADA')::integer,
    count(*) filter (where t.status in ('PRE_MATRICULADO','CONFIRMADA'))::integer
  into v_technical_prematriculas, v_technical_matriculas, v_technical_occupancy
  from public.technical_pre_enrollments t
  where t.academic_year = 2027;

  select coalesce(sum(
    coalesce(c.meta_matutino, 0)
    + coalesce(c.meta_vespertino, 0)
    + coalesce(c.meta_sabado, 0)
    + coalesce(c.meta_domingo, 0)
  ), 0)::integer
  into v_technical_meta
  from public.technical_offer_catalog c
  where c.academic_year = 2027 and c.active = true;

  v_technical_available := greatest(0, v_technical_meta - v_technical_occupancy);

  return jsonb_build_object(
    'unique_students', v_unique_students,
    'active_enrollments', v_active_enrollments,
    'regular_active', v_regular_active,
    'total_becas', v_total_becas,
    'active_courses', v_active_courses,
    'technical_prematriculas', v_technical_prematriculas,
    'technical_matriculas', v_technical_matriculas,
    'technical_occupancy', v_technical_occupancy,
    'technical_meta', v_technical_meta,
    'technical_available', v_technical_available
  );
end;
$$;

revoke all on function public.get_dashboard_summary() from public, anon;
grant execute on function public.get_dashboard_summary() to authenticated;
