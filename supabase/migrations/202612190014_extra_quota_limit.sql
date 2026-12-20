-- Permite ajustar manualmente el máximo de matrículas adicionales por curso.
-- NULL conserva la regla institucional: Arte y Cultura 3; Comercio e Industria 5.
alter table public.clm_catalog_offerings
  add column if not exists extra_quota_limit integer null
  check (extra_quota_limit is null or extra_quota_limit between 0 and 9999);
