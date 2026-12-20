-- Dodaje unikalny slug do room_types, aby katalog na stronie www był w 100% sterowany z Supabase

ALTER TABLE public.room_types
  ADD COLUMN IF NOT EXISTS slug text;

UPDATE public.room_types
SET slug = CASE id
  WHEN 'type-double' THEN 'pokoj-dwuosobowy'
  WHEN 'type-triple-basic' THEN 'pokoj-trzyosobowy-basic'
  WHEN 'type-family-1br' THEN 'apartament-rodzinny-1-sypialnia'
  ELSE regexp_replace(
    lower(
      translate(
        name,
        'ąćęłńóśźżĄĆĘŁŃÓŚŹŻ ',
        'acelnoszzACELNOSZZ-'
      )
    ),
    '[^a-z0-9-]+',
    '',
    'g'
  ) || '-' || substr(id, 1, 6)
END
WHERE slug IS NULL OR slug = '';

ALTER TABLE public.room_types
  ALTER COLUMN slug SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_room_types_slug
  ON public.room_types (slug);
