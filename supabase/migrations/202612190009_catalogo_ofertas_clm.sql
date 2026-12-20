-- Catálogo oficial de Cursos y Oferta CLM 2027 (11 columnas sincronizadas)
-- Se aplica después de 202612190008_permisos_hojas_y_matriculas.sql

create table if not exists public.clm_catalog_offerings (
  id uuid primary key default gen_random_uuid(),
  external_id text not null unique,
  indicador text not null check (indicador in ('ARTE Y CULTURA', 'COMERCIO', 'INDUSTRIA')),
  sector text not null,
  curso text not null,
  meta_matutino integer not null default 20 check (meta_matutino >= 0),
  meta_vespertino integer not null default 20 check (meta_vespertino >= 0),
  meta_sabatino integer not null default 0 check (meta_sabatino >= 0),
  meta_dominical integer not null default 0 check (meta_dominical >= 0),
  becas integer not null default 40 check (becas >= 0),
  turno text not null default '',
  dias text not null default '',
  fecha_inicio text not null default '',
  horario text not null default '',
  active boolean not null default true,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

create index if not exists clm_catalog_offerings_curso_idx
  on public.clm_catalog_offerings (upper(curso), upper(turno))
  where active = true;

alter table public.clm_catalog_offerings enable row level security;

drop policy if exists clm_catalog_offerings_read on public.clm_catalog_offerings;
create policy clm_catalog_offerings_read
  on public.clm_catalog_offerings
  for select
  to authenticated
  using (public.is_active_user());

drop policy if exists clm_catalog_offerings_manage on public.clm_catalog_offerings;
create policy clm_catalog_offerings_manage
  on public.clm_catalog_offerings
  for insert
  to authenticated
  with check (public.current_role() in ('SUPERADMINISTRADOR', 'ADMINISTRADOR'));

drop policy if exists clm_catalog_offerings_update on public.clm_catalog_offerings;
create policy clm_catalog_offerings_update
  on public.clm_catalog_offerings
  for update
  to authenticated
  using (public.current_role() in ('SUPERADMINISTRADOR', 'ADMINISTRADOR'))
  with check (public.current_role() in ('SUPERADMINISTRADOR', 'ADMINISTRADOR'));

drop policy if exists clm_catalog_offerings_delete on public.clm_catalog_offerings;
create policy clm_catalog_offerings_delete
  on public.clm_catalog_offerings
  for delete
  to authenticated
  using (public.current_role() = 'SUPERADMINISTRADOR');

revoke all on public.clm_catalog_offerings from public, anon;
grant select, insert, update, delete on public.clm_catalog_offerings to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'clm_catalog_offerings'
    ) then
      alter publication supabase_realtime add table public.clm_catalog_offerings;
    end if;
  end if;
end $$;
