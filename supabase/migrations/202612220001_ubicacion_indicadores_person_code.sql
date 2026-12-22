-- ============================================================================
-- Migración: Ubicación de aula, nuevos indicadores (TIC, CLM, EC, ING, AYC)
-- y N.° Código Personas.
-- Ejecutar en Supabase -> SQL Editor.
-- ============================================================================

-- 1. Agregar columna ubicacion en el catálogo de cursos (si no existe)
alter table if exists public.clm_catalog_offerings
  add column if not exists ubicacion text default '';

-- 2. Actualizar restricción CHECK de indicador (si existe) para permitir
--    TIC, CLM, EC, ING, AYC (además de los valores anteriores por compatibilidad)
do $$
declare
  c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.clm_catalog_offerings'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%indicador%'
  loop
    execute format('alter table public.clm_catalog_offerings drop constraint %I', c.conname);
  end loop;

  alter table public.clm_catalog_offerings
    add constraint clm_catalog_offerings_indicador_check
    check (indicador in ('TIC', 'CLM', 'EC', 'ING', 'AYC', 'ARTE Y CULTURA', 'COMERCIO', 'INDUSTRIA'));
end $$;

-- 3. Agregar N.° Código Personas en students y Ubicación de Aula en matrículas / prematrículas
alter table if exists public.students
  add column if not exists person_code text default '';

alter table if exists public.enrollments
  add column if not exists classroom_location text default '';

alter table if exists public.technical_pre_enrollments
  add column if not exists classroom_location text default '';
