-- Bloqueo automático en base de datos cuando se cumple la meta de un curso en su turno.
-- Evita sobrecupo concurrente mediante bloqueo FOR UPDATE sobre academic_offerings.
-- Se aplica después de 202612190005_estudiantes_vista_auditoria.sql

create or replace function public.enforce_course_shift_quota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_offering record;
  v_enrolled integer := 0;
  v_course_norm text;
  v_shift_norm text;
begin
  -- Solo validar cuando la matrícula queda ACTIVA
  if new.status <> 'ACTIVA' then
    return new;
  end if;

  -- En UPDATE, si no cambió ni el curso, ni el turno, ni la oferta, ni se reactivó, no rebloquear
  if tg_op = 'UPDATE'
     and old.status = 'ACTIVA'
     and old.offering_id is not distinct from new.offering_id
     and upper(trim(coalesce(old.specialty_course, ''))) = upper(trim(coalesce(new.specialty_course, '')))
     and upper(trim(coalesce(old.shift_name, ''))) = upper(trim(coalesce(new.shift_name, ''))) then
    return new;
  end if;

  -- 1. Si hay offering_id explícito, bloquear fila de oferta y contar matrículas activas en esa oferta/turno
  if new.offering_id is not null then
    select o.id, o.capacity, c.name as course_name, sh.name as shift_name
    into v_offering
    from public.academic_offerings o
    join public.courses c on c.id = o.course_id
    join public.shifts sh on sh.id = o.shift_id
    where o.id = new.offering_id
    for update of o;

    if v_offering.id is not null and coalesce(v_offering.capacity, 0) > 0 then
      select count(*)::integer into v_enrolled
      from public.enrollments e
      where e.status = 'ACTIVA'
        and e.id is distinct from new.id
        and (
          e.offering_id = v_offering.id
          or (
            upper(trim(coalesce(e.specialty_course, ''))) = upper(trim(v_offering.course_name))
            and upper(trim(coalesce(e.shift_name, ''))) = upper(trim(v_offering.shift_name))
          )
        );

      if v_enrolled >= v_offering.capacity then
        raise exception 'META CUMPLIDA: El curso "%" en el turno "%" ya cumplió su meta (%/%). No se podrá matricular en este curso y turno.',
          v_offering.course_name, v_offering.shift_name, v_enrolled, v_offering.capacity;
      end if;
    end if;
    return new;
  end if;

  -- 2. Si se capturó manualmente curso + turno sin offering_id, buscar oferta coincidente
  v_course_norm := upper(trim(coalesce(new.specialty_course, '')));
  v_shift_norm := upper(trim(coalesce(new.shift_name, '')));

  if v_course_norm <> '' and v_shift_norm <> '' then
    select o.id, o.capacity, c.name as course_name, sh.name as shift_name
    into v_offering
    from public.academic_offerings o
    join public.courses c on c.id = o.course_id
    join public.shifts sh on sh.id = o.shift_id
    where o.active = true
      and upper(trim(c.name)) = v_course_norm
      and upper(trim(sh.name)) = v_shift_norm
    limit 1
    for update of o;

    if v_offering.id is not null and coalesce(v_offering.capacity, 0) > 0 then
      select count(*)::integer into v_enrolled
      from public.enrollments e
      where e.status = 'ACTIVA'
        and e.id is distinct from new.id
        and (
          e.offering_id = v_offering.id
          or (
            upper(trim(coalesce(e.specialty_course, ''))) = v_course_norm
            and upper(trim(coalesce(e.shift_name, ''))) = v_shift_norm
          )
        );

      if v_enrolled >= v_offering.capacity then
        raise exception 'META CUMPLIDA: El curso "%" en el turno "%" ya cumplió su meta (%/%). No se podrá matricular en este curso y turno.',
          v_offering.course_name, v_offering.shift_name, v_enrolled, v_offering.capacity;
      end if;
    end if;
  end if;

  return new;
end $$;

drop trigger if exists trg_enforce_course_shift_quota on public.enrollments;
create trigger trg_enforce_course_shift_quota
before insert or update on public.enrollments
for each row
execute function public.enforce_course_shift_quota();
