-- Chat privado 1-a-1 + Comunicados Oficiales (solo Admin / Superadmin)
-- Privacidad garantizada a nivel de RLS en PostgreSQL.

ALTER TABLE public.team_messages
  ADD COLUMN IF NOT EXISTS recipient_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS recipient_name text,
  ADD COLUMN IF NOT EXISTS is_broadcast boolean NOT NULL DEFAULT false;

DELETE FROM public.team_messages
WHERE recipient_id IS NULL AND is_broadcast = false;

ALTER TABLE public.team_messages
  DROP CONSTRAINT IF EXISTS team_messages_target_check;

ALTER TABLE public.team_messages
  ADD CONSTRAINT team_messages_target_check
  CHECK (
    (is_broadcast = true AND recipient_id IS NULL)
    OR (is_broadcast = false AND recipient_id IS NOT NULL)
  );

CREATE INDEX IF NOT EXISTS idx_team_messages_pair
  ON public.team_messages (sender_id, recipient_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_team_messages_recipient
  ON public.team_messages (recipient_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_team_messages_broadcast
  ON public.team_messages (is_broadcast, created_at DESC)
  WHERE is_broadcast = true;

DROP POLICY IF EXISTS team_messages_select_active ON public.team_messages;
DROP POLICY IF EXISTS team_messages_insert_active ON public.team_messages;
DROP POLICY IF EXISTS team_messages_insert_own ON public.team_messages;
DROP POLICY IF EXISTS team_messages_delete_superadmin ON public.team_messages;
DROP POLICY IF EXISTS team_messages_select_private_or_broadcast ON public.team_messages;
DROP POLICY IF EXISTS team_messages_insert_private_or_admin_broadcast ON public.team_messages;
DROP POLICY IF EXISTS team_messages_delete_policy ON public.team_messages;

CREATE POLICY team_messages_select_private_or_broadcast
  ON public.team_messages
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.active = true
    )
    AND (
      is_broadcast = true
      OR sender_id = auth.uid()
      OR recipient_id = auth.uid()
    )
  );

CREATE POLICY team_messages_insert_private_or_admin_broadcast
  ON public.team_messages
  FOR INSERT
  TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.active = true
    )
    AND (
      (is_broadcast = false AND recipient_id IS NOT NULL AND recipient_id <> auth.uid())
      OR (
        is_broadcast = true
        AND recipient_id IS NULL
        AND EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.id = auth.uid()
            AND p.active = true
            AND upper(p.role::text) IN ('SUPERADMINISTRADOR', 'ADMINISTRADOR')
        )
      )
    )
  );

CREATE POLICY team_messages_delete_policy
  ON public.team_messages
  FOR DELETE
  TO authenticated
  USING (
    sender_id = auth.uid()
    OR (
      is_broadcast = true
      AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = auth.uid()
          AND p.active = true
          AND upper(p.role::text) = 'SUPERADMINISTRADOR'
      )
    )
  );

CREATE OR REPLACE FUNCTION public.get_team_chat_contacts()
RETURNS TABLE (
  id uuid,
  full_name text,
  role text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.active = true
  ) THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT p.id, p.full_name::text, p.role::text
  FROM public.profiles p
  WHERE p.active = true
    AND p.id <> auth.uid()
  ORDER BY p.full_name ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_team_chat_contacts() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_team_chat_contacts() FROM anon;
GRANT EXECUTE ON FUNCTION public.get_team_chat_contacts() TO authenticated;
