-- Habilitar Supabase Realtime para Prematrícula Técnica
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'technical_pre_enrollments'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.technical_pre_enrollments;
  END IF;
END $$;
