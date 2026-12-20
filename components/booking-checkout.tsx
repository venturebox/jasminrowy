'use client'

import { AlertCircle, ArrowRight, Check, Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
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

  const lastFetchedRangeRef = useRef<string | null>(
    initialAvailability ? `${slug}:${initialCheckIn}:${initialCheckOut}` : null,
  )

  useEffect(() => {
    if (nights < 1) return
    const key = `${slug}:${checkIn}:${checkOut}`
    if (lastFetchedRangeRef.current === key) return

    let active = true
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      lastFetchedRangeRef.current = key
      setChecking(true)
      try {
        const res = await fetch(
          `/api/availability?slug=${encodeURIComponent(slug)}&checkIn=${encodeURIComponent(checkIn)}&checkOut=${encodeURIComponent(checkOut)}`,
          { signal: controller.signal },
        )
        if (!res.ok || !active) return
        const data = (await res.json()) as {
          availability?: Record<string, RoomAvailabilityResult>
        }
        if (active && data.availability?.[slug]) {
          setAvailability(data.availability[slug])
        }
      } catch {
        // Ignoruj błędy sieci przy wpisywaniu daty lub przerwaniu żądania
      } finally {
        if (active) setChecking(false)
      }
    }, 200)

    return () => {
      active = false
      clearTimeout(timer)
      controller.abort()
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
    : availability.status === 'available' || availability.status === 'limited'
      ? 'border-emerald-200/80 bg-emerald-50/70 text-emerald-900'
      : 'border-rose-200/80 bg-rose-50/80 text-rose-900'

  return (
    <div id="rezerwacja">
      <div className="booking-panel-heading">
        <div>
          <p className="eyebrow">REZERWACJA ONLINE</p>
          <h2 id="booking-panel-title">Zarezerwuj pobyt</h2>
        </div>
        <span className="booking-price tabular-nums">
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
        <div className="mt-2 space-y-3 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 text-sm">
          <div className="flex items-center justify-between text-xs tabular-nums text-stone-600">
            <span>
              {nights} {nights === 1 ? 'noc' : nights < 5 ? 'noce' : 'nocy'} × {effectiveNightPrice} zł
            </span>
            <strong className="text-sm font-bold tabular-nums text-stone-950">{totalAmount} zł</strong>
          </div>

          <div className="border-t border-stone-200/80 pt-2.5">
            <p className="mb-2 text-[11px] font-medium text-stone-500">Forma płatności</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentPlan('full')}
                aria-pressed={paymentPlan === 'full'}
                className={`flex flex-col gap-0.5 rounded-lg border px-3 py-2 text-left transition ${
                  paymentPlan === 'full'
                    ? 'border-emerald-900 bg-white text-stone-950 ring-1 ring-emerald-900/15 shadow-xs'
                    : 'border-stone-200 bg-white/50 text-stone-600 hover:border-stone-300 hover:bg-white'
                }`}
              >
                <span className="flex items-center justify-between gap-1 text-xs font-semibold">
                  <span>Całość (100%)</span>
                  {paymentPlan === 'full' && (
                    <Check className="h-3.5 w-3.5 text-emerald-800" aria-hidden="true" />
                  )}
                </span>
                <span className="text-xs font-medium tabular-nums text-stone-700">
                  {totalAmount} zł
                </span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentPlan('deposit_30')}
                aria-pressed={paymentPlan === 'deposit_30'}
                className={`flex flex-col gap-0.5 rounded-lg border px-3 py-2 text-left transition ${
                  paymentPlan === 'deposit_30'
                    ? 'border-emerald-900 bg-white text-stone-950 ring-1 ring-emerald-900/15 shadow-xs'
                    : 'border-stone-200 bg-white/50 text-stone-600 hover:border-stone-300 hover:bg-white'
                }`}
              >
                <span className="flex items-center justify-between gap-1 text-xs font-semibold">
                  <span>Zaliczka (30%)</span>
                  {paymentPlan === 'deposit_30' && (
                    <Check className="h-3.5 w-3.5 text-emerald-800" aria-hidden="true" />
                  )}
                </span>
                <span className="text-xs font-medium tabular-nums text-stone-700">
                  {depositAmount} zł
                </span>
              </button>
            </div>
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
        className={`mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold transition ${
          isBookable && !checking
            ? 'cursor-pointer bg-emerald-950 text-white shadow-sm hover:bg-emerald-800'
            : 'cursor-not-allowed bg-stone-200 text-stone-500'
        }`}
      >
        {isBookable ? (
          <>
            Rezerwuję <ArrowRight className="h-4 w-4" aria-hidden="true" />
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
