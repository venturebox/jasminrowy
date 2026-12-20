-- Przywraca uprawnienia tabelaryczne (GRANT) dla anon i authenticated na room_types, units i daily_rates
-- Polityki RLS pozostają bez zmian (publiczny odczyt, zapis tylko dla roli admin w app_metadata).

GRANT SELECT ON public.room_types TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.room_types TO authenticated;

GRANT SELECT ON public.units TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.units TO authenticated;

GRANT SELECT ON public.daily_rates TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.daily_rates TO authenticated;
