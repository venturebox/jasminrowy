'use client'

import { AlertCircle, ArrowRight, Check, Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import type { CheckoutPaymentPlan } from '@/app/(site)/apartament/[slug]/actions'
import type { RoomAvailabilityResult } from '@/lib/availability-server'

interface BookingCheckoutProps {
  slug: string
  roomName: string
  pricePerNight: number
  maxGuests: number
  initialCheckIn: string
  initialCheckOut: string
  initialGuests: number
  minDate: string
  initialAvailability?: RoomAvailabilityResult
}

function diffNights(checkIn: string, checkOut: string): number {
  const start = Date.parse(`${checkIn}T00:00:00Z`)
  const end = Date.parse(`${checkOut}T00:00:00Z`)
  if (Number.isNaN(start) || Number.isNaN(end)) return 0
  return Math.max(0, Math.round((end - start) / 86_400_000))
}

export default function BookingCheckout({
  slug,
  pricePerNight,
  maxGuests,
  initialCheckIn,
  initialCheckOut,
  initialGuests,
  minDate,
  initialAvailability,
}: BookingCheckoutProps) {
  const router = useRouter()
  const [checkIn, setCheckIn] = useState(initialCheckIn)
  const [checkOut, setCheckOut] = useState(initialCheckOut)
  const [guestsCount, setGuestsCount] = useState(initialGuests)
  const [paymentPlan, setPaymentPlan] = useState<CheckoutPaymentPlan>('full')
  const [availability, setAvailability] = useState<RoomAvailabilityResult | undefined>(
    initialAvailability,
  )
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const nights = useMemo(() => diffNights(checkIn, checkOut), [checkIn, checkOut])
  const totalAmount =
    availability && availability.nights === nights && nights > 0
      ? availability.totalPrice
      : nights * pricePerNight
  const effectiveNightPrice =
    nights > 0 ? Math.round(totalAmount / nights) : pricePerNight
  const depositAmount = Math.round(totalAmount * 0.3)

  useEffect(() => {
    if (nights < 1) return
    let active = true
    const timer = setTimeout(async () => {
      setChecking(true)
      try {
        const res = await fetch(
          `/api/availability?slug=${encodeURIComponent(slug)}&checkIn=${encodeURIComponent(checkIn)}&checkOut=${encodeURIComponent(checkOut)}`,
        )
        if (!res.ok || !active) return
        const data = (await res.json()) as {
          availability?: Record<string, RoomAvailabilityResult>
        }
        if (active && data.availability?.[slug]) {
          setAvailability(data.availability[slug])
        }
      } catch {
        // Ignoruj błędy sieci przy wpisywaniu daty
      } finally {
        if (active) setChecking(false)
      }
    }, 200)

    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [slug, checkIn, checkOut, nights])

  const isBookable = nights >= 1 && (availability ? availability.isBookable : true)

  const handleStartBooking = () => {
    if (nights < 1) {
      setError('Wybierz poprawną datę przyjazdu i wyjazdu (min. 1 noc).')
      return
    }
    if (availability && !availability.isBookable) {
      setError(availability.statusMessage)
      return
    }
    setError(null)
    const params = new URLSearchParams({
      checkIn,
      checkOut,
      guests: String(guestsCount),
      plan: paymentPlan,
    })
    router.push(`/apartament/${slug}/rezerwacja?${params.toString()}`)
  }

  const statusTone = !availability
    ? 'border-stone-200 bg-stone-50 text-stone-700'
    : availability.status === 'available'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
      : availability.status === 'limited'
        ? 'border-amber-200 bg-amber-50 text-amber-900'
        : 'border-rose-200 bg-rose-50 text-rose-900'

  return (
    <div id="rezerwacja">
      <div className="booking-panel-heading">
        <div>
          <p className="eyebrow">REZERWACJA ONLINE</p>
          <h2 id="booking-panel-title">Zarezerwuj pobyt</h2>
        </div>
        <span className="booking-price">
          <strong>{effectiveNightPrice} zł</strong>
          <small>/ noc</small>
        </span>
      </div>

      <div className="booking-dates">
        <label>
          Przyjazd
          <input
            aria-label="Data przyjazdu"
            type="date"
            min={minDate}
            value={checkIn}
            onChange={(e) => {
              const nextIn = e.target.value
              setCheckIn(nextIn)
              if (checkOut <= nextIn) {
                const d = new Date(`${nextIn}T00:00:00Z`)
                d.setUTCDate(d.getUTCDate() + 1)
                setCheckOut(d.toISOString().slice(0, 10))
              }
            }}
            required
          />
        </label>
        <label>
          Wyjazd
          <input
            aria-label="Data wyjazdu"
            type="date"
            min={checkIn}
            value={checkOut}
            onChange={(e) => setCheckOut(e.target.value)}
            required
          />
        </label>
        <label>
          Goście
          <input
            aria-label="Liczba gości"
            type="number"
            min={1}
            max={maxGuests}
            value={guestsCount}
            onChange={(e) =>
              setGuestsCount(Math.min(maxGuests, Math.max(1, Number(e.target.value) || 1)))
            }
            required
          />
        </label>
      </div>

      {nights > 0 && (
        <div
          className={`mb-3 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${statusTone}`}
          role="status"
        >
          {checking ? (
            <>
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
              <span>Sprawdzam dostępność w tym terminie...</span>
            </>
          ) : (
            <>
              {isBookable ? (
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>
                {availability?.statusMessage ?? 'Sprawdź dostępność dla wybranego terminu'}
              </span>
            </>
          )}
        </div>
      )}

      {nights > 0 && isBookable && (
        <div className="mt-2 space-y-2.5 rounded-xl border border-stone-200/80 bg-stone-50/80 p-3.5 text-sm">
          <div className="flex items-center justify-between text-stone-700">
            <span>
              {nights} {nights === 1 ? 'noc' : nights < 5 ? 'noce' : 'nocy'} × {effectiveNightPrice} zł
            </span>
            <strong className="tabular-nums text-stone-900">{totalAmount} zł</strong>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => setPaymentPlan('full')}
              className={`rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                paymentPlan === 'full'
                  ? 'border-emerald-800 bg-emerald-800 text-white'
                  : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
              }`}
            >
              <div className="font-semibold">Całość (100%)</div>
              <div className="tabular-nums opacity-85">{totalAmount} zł</div>
            </button>
            <button
              type="button"
              onClick={() => setPaymentPlan('deposit_30')}
              className={`rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                paymentPlan === 'deposit_30'
                  ? 'border-emerald-800 bg-emerald-800 text-white'
                  : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
              }`}
            >
              <div className="font-semibold">Zaliczka (30%)</div>
              <div className="tabular-nums opacity-85">{depositAmount} zł</div>
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={handleStartBooking}
        disabled={!isBookable || checking}
        className="booking-submit mt-4 w-full cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isBookable ? (
          <>
            Rezerwuję <ArrowRight aria-hidden="true" />
          </>
        ) : (
          'Termin niedostępny'
        )}
      </button>

      <p className="booking-note">
        <Check aria-hidden="true" /> Natychmiastowe potwierdzenie · Płatność Autopay
      </p>
    </div>
  )
}
