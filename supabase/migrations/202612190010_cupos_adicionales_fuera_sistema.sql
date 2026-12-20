-- Cupos adicionales fuera de sistema al completarse la meta de cualquier curso/turno:
-- ARTE Y CULTURA: 3 cupos adicionales · COMERCIO / INDUSTRIA: 5 cupos adicionales.
-- No se cuentan en las metas reales y registran el aviso institucional en Observaciones.
-- Se aplica después de 202612190009_catalogo_ofertas_clm.sql

alter table public.enrollments
  add column if not exists is_extra_quota boolean not null default false;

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
  -- Columnas de trazabilidad de creación y actualización
  coalesce(p.email, e.registered_by_email) as created_by_email,
  e.registered_at as created_at,
  coalesce(pu.email, p.email, e.registered_by_email) as updated_by_email,
  -- Indicador de cupo adicional fuera de sistema (anexado al final)
  e.is_extra_quota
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

-- Actualizar trigger de cupos para soportar 3 adicionales en Arte y 5 en Comercio/Industria
create or replace function public.enforce_course_shift_quota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_offering record;
  v_regular integer := 0;
  v_extra integer := 0;
  v_extra_limit integer := 5;
  v_course_norm text;
  v_shift_norm text;
  v_sector_upper text;
  v_notice text := 'CUPO ADICIONAL (FUERA DE SISTEMA): Usted se encuentra matriculado(a) en cupo adicional fuera de sistema; no obstante, deberá presentarse puntualmente a clases desde la fecha de inicio para conservar su cupo asignado.';
begin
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
    select o.id, o.capacity, c.name as course_name, sh.name as shift_name, sec.name as sector_name
    into v_offering
    from public.academic_offerings o
    join public.courses c on c.id = o.course_id
    join public.areas a on a.id = c.area_id
    join public.sectors sec on sec.id = a.sector_id
    join public.shifts sh on sh.id = o.shift_id
    where o.id = new.offering_id
    for update of o;
  elsif v_course_norm <> '' and v_shift_norm <> '' then
    select o.id, o.capacity, c.name as course_name, sh.name as shift_name, sec.name as sector_name
    into v_offering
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

  if v_offering.id is not null and coalesce(v_offering.capacity, 0) > 0 then
    v_sector_upper := upper(coalesce(new.sector_name, v_offering.sector_name, ''));
    v_extra_limit := case when v_sector_upper like '%ARTE%' or v_sector_upper like '%CULTUR%' then 3 else 5 end;

    select
      count(*) filter (where not coalesce(e.is_extra_quota, false))::integer,
      count(*) filter (where coalesce(e.is_extra_quota, false))::integer
    into v_regular, v_extra
    from public.enrollments e
    where e.status = 'ACTIVA'
      and e.id is distinct from new.id
      and (
        e.offering_id = v_offering.id
        or (
          upper(trim(coalesce(e.specialty_course, ''))) = upper(trim(v_offering.course_name))
          and (
            upper(trim(coalesce(e.shift_name, ''))) = upper(trim(v_offering.shift_name))
            or (upper(trim(v_offering.shift_name)) like '%SABAD%' and upper(trim(coalesce(e.shift_name, ''))) like '%SABAD%')
            or (upper(trim(v_offering.shift_name)) like '%DOMING%' and upper(trim(coalesce(e.shift_name, ''))) like '%DOMING%')
          )
        )
      );

    if v_regular >= v_offering.capacity then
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
          v_offering.course_name, v_offering.shift_name, v_regular, v_offering.capacity, v_extra_limit, v_extra, v_extra_limit;
      end if;
    else
      new.is_extra_quota := false;
    end if;
  end if;

  return new;
end $$;
