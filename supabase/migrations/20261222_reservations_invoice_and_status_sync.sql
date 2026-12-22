-- Dodanie kolumny invoice (jsonb) do tabeli reservations oraz korekta niespójnych statusów
-- (rezerwacje nieopłacone z 0 zł wpłaty nie mogą mieć statusu confirmed/deposit).

ALTER TABLE public.reservations
ADD COLUMN IF NOT EXISTS invoice jsonb;

UPDATE public.reservations
SET status = 'pending'
WHERE status IN ('confirmed', 'deposit')
  AND payment_status = 'unpaid'
  AND COALESCE(paid_amount, 0) = 0;
