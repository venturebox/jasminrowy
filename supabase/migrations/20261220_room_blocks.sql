-- Tabela blokad dni na poziomie pojedynczego pokoju (unit_id)
-- Obsługuje blokadę meldunku ('checkin_closed') oraz całkowite wyłączenie pokoju ('closed')

CREATE TABLE IF NOT EXISTS public.room_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id text NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  room_type_id text NOT NULL REFERENCES public.room_types(id) ON DELETE CASCADE,
  date date NOT NULL,
  block_type text NOT NULL CHECK (block_type IN ('checkin_closed', 'closed')),
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (unit_id, date)
);

CREATE INDEX IF NOT EXISTS idx_room_blocks_room_type_date
  ON public.room_blocks (room_type_id, date);

ALTER TABLE public.room_blocks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read room_blocks" ON public.room_blocks;
CREATE POLICY "Public read room_blocks"
  ON public.room_blocks FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admin write room_blocks" ON public.room_blocks;
CREATE POLICY "Admin write room_blocks"
  ON public.room_blocks FOR ALL
  USING (auth.jwt() -> 'app_metadata' ->> 'role' = 'admin')
  WITH CHECK (auth.jwt() -> 'app_metadata' ->> 'role' = 'admin');

GRANT SELECT ON public.room_blocks TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.room_blocks TO authenticated;
