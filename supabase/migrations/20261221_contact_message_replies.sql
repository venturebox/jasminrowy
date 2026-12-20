-- Tabela przechowująca odpowiedzi administratora na wiadomości z formularza /kontakt
-- Odczyt i zapis wyłącznie dla zalogowanych administratorów.

CREATE TABLE IF NOT EXISTS public.contact_message_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.contact_messages(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(trim(body)) >= 1),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS contact_message_replies_message_id_idx
  ON public.contact_message_replies (message_id, created_at ASC);

ALTER TABLE public.contact_message_replies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin manage contact_message_replies" ON public.contact_message_replies;
CREATE POLICY "Admin manage contact_message_replies"
  ON public.contact_message_replies FOR ALL
  TO authenticated
  USING ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin')
  WITH CHECK ((select auth.jwt()) -> 'app_metadata' ->> 'role' = 'admin');

GRANT SELECT, INSERT, UPDATE, DELETE ON public.contact_message_replies TO authenticated;
