-- Tabla de mensajería interna de coordinación del equipo CLM 2027 (Supabase Realtime)
CREATE TABLE IF NOT EXISTS public.team_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_name text NOT NULL,
  sender_role text NOT NULL DEFAULT 'COLABORADOR',
  message text NOT NULL CHECK (char_length(trim(message)) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_team_messages_created_at ON public.team_messages(created_at DESC);

ALTER TABLE public.team_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "team_messages_select_active" ON public.team_messages;
CREATE POLICY "team_messages_select_active"
  ON public.team_messages FOR SELECT
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.active = true)
  );

DROP POLICY IF EXISTS "team_messages_insert_own" ON public.team_messages;
CREATE POLICY "team_messages_insert_own"
  ON public.team_messages FOR INSERT
  TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.active = true)
  );

DROP POLICY IF EXISTS "team_messages_delete_superadmin" ON public.team_messages;
CREATE POLICY "team_messages_delete_superadmin"
  ON public.team_messages FOR DELETE
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.active = true AND p.role = 'SUPERADMINISTRADOR')
  );

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'team_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.team_messages;
  END IF;
END $$;
