-- Metas separadas para los seis turnos de sábado y domingo.
-- Conserva las metas agrupadas existentes colocándolas inicialmente en "Todo el día".
alter table public.clm_catalog_offerings
  add column if not exists meta_sab_matutino integer not null default 0 check (meta_sab_matutino >= 0),
  add column if not exists meta_sab_vespertino integer not null default 0 check (meta_sab_vespertino >= 0),
  add column if not exists meta_sab_todo integer not null default 0 check (meta_sab_todo >= 0),
  add column if not exists meta_dom_matutino integer not null default 0 check (meta_dom_matutino >= 0),
  add column if not exists meta_dom_vespertino integer not null default 0 check (meta_dom_vespertino >= 0),
  add column if not exists meta_dom_todo integer not null default 0 check (meta_dom_todo >= 0);

update public.clm_catalog_offerings
set meta_sab_todo = meta_sabatino
where meta_sabatino > 0
  and meta_sab_matutino = 0 and meta_sab_vespertino = 0 and meta_sab_todo = 0;

update public.clm_catalog_offerings
set meta_dom_todo = meta_dominical
where meta_dominical > 0
  and meta_dom_matutino = 0 and meta_dom_vespertino = 0 and meta_dom_todo = 0;
