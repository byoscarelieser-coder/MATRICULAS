-- Independent sector attribution for technical pre-enrollments.
alter table public.technical_pre_enrollments
  add column if not exists technical_sector text;

alter table public.technical_pre_enrollments
  drop constraint if exists technical_pre_enrollments_sector_check;
alter table public.technical_pre_enrollments
  add constraint technical_pre_enrollments_sector_check
  check (technical_sector is null or technical_sector in ('COMERCIO Y SERVICIO', 'INDUSTRIA Y CONSTRUCCIÓN'));

create index if not exists technical_pre_enrollments_sector_idx
  on public.technical_pre_enrollments(technical_sector);

comment on column public.technical_pre_enrollments.technical_sector
  is 'Technical training sector, independent of CLM indicators.';
