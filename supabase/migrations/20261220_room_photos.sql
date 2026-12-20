-- Tabela zdjęć przypisanych do typu pokoju (room_type_id)
-- Umożliwia zarządzanie galerią pokoju, wybór okładki WWW (is_cover) oraz kolejnością (sort_order)

CREATE TABLE IF NOT EXISTS public.room_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_type_id text NOT NULL REFERENCES public.room_types(id) ON DELETE CASCADE,
  url text NOT NULL,
  storage_path text,
  alt text NOT NULL DEFAULT '',
  is_cover boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_room_photos_type_order
  ON public.room_photos (room_type_id, sort_order, created_at);

ALTER TABLE public.room_photos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read room_photos" ON public.room_photos;
CREATE POLICY "Public read room_photos"
  ON public.room_photos FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admin write room_photos" ON public.room_photos;
CREATE POLICY "Admin write room_photos"
  ON public.room_photos FOR ALL
  USING (auth.jwt() -> 'app_metadata' ->> 'role' = 'admin')
  WITH CHECK (auth.jwt() -> 'app_metadata' ->> 'role' = 'admin');

GRANT SELECT ON public.room_photos TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.room_photos TO authenticated;
