-- Registra cambios reales del dashboard de oferta en la bitácora institucional.
-- Aplicar después de 202612190010_cupos_adicionales_fuera_sistema.sql.
do $$
begin
  if to_regclass('public.clm_catalog_offerings') is null then
    raise exception 'Falta aplicar 202612190009_catalogo_ofertas_clm.sql primero';
  end if;
  if to_regclass('public.audit_log') is null then
    raise exception 'Falta aplicar la migración que crea public.audit_log';
  end if;
end $$;

drop trigger if exists audit_clm_catalog_offerings on public.clm_catalog_offerings;
create trigger audit_clm_catalog_offerings
  after insert or update or delete on public.clm_catalog_offerings
  for each row execute function public.audit_row_change();
