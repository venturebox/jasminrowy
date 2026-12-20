-- Rozszerza tabelę room_blocks o warunek wyłącznego źródła rezerwacji (allowed_source)
-- oraz dopuszcza wpisy zawierające wyłącznie ograniczenie źródła (block_type IS NULL).

ALTER TABLE public.room_blocks
  ALTER COLUMN block_type DROP NOT NULL;

ALTER TABLE public.room_blocks
  ADD COLUMN IF NOT EXISTS allowed_source text
  CHECK (
    allowed_source IS NULL
    OR allowed_source IN ('direct', 'website', 'booking_com', 'beds24', 'other')
  );

ALTER TABLE public.room_blocks
  DROP CONSTRAINT IF EXISTS room_blocks_non_empty_rule;

ALTER TABLE public.room_blocks
  ADD CONSTRAINT room_blocks_non_empty_rule
  CHECK (block_type IS NOT NULL OR allowed_source IS NOT NULL);
