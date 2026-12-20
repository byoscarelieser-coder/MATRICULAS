-- ============================================================================
-- Igualar los campos de la hoja de Prematrícula Técnica con la Ficha CLM 2027
-- manteniendo su base de datos completamente independiente.
-- ============================================================================

ALTER TABLE public.technical_pre_enrollments
  ADD COLUMN IF NOT EXISTS identification_type text,
  ADD COLUMN IF NOT EXISTS birth_place text,
  ADD COLUMN IF NOT EXISTS ethnicity text,
  ADD COLUMN IF NOT EXISTS language text,
  ADD COLUMN IF NOT EXISTS district text,
  ADD COLUMN IF NOT EXISTS home_phone text,
  ADD COLUMN IF NOT EXISTS profession_occupation text,
  ADD COLUMN IF NOT EXISTS is_working text,
  ADD COLUMN IF NOT EXISTS household_members_count integer,
  ADD COLUMN IF NOT EXISTS scholarship_type text,
  ADD COLUMN IF NOT EXISTS is_repeater boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS class_days text;
