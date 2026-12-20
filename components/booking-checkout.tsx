'use client'

import { ArrowRight, Check } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import type { CheckoutPaymentPlan } from '@/app/(site)/apartament/[slug]/actions'

interface BookingCheckoutProps {
  slug: string
  roomName: string
  pricePerNight: number
  maxGuests: number
  initialCheckIn: string
  initialCheckOut: string
  initialGuests: number
  minDate: string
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
}: BookingCheckoutProps) {
  const router = useRouter()
  const [checkIn, setCheckIn] = useState(initialCheckIn)
  const [checkOut, setCheckOut] = useState(initialCheckOut)
  const [guestsCount, setGuestsCount] = useState(initialGuests)
  const [paymentPlan, setPaymentPlan] = useState<CheckoutPaymentPlan>('full')
  const [error, setError] = useState<string | null>(null)

  const nights = useMemo(() => diffNights(checkIn, checkOut), [checkIn, checkOut])
  const totalAmount = nights * pricePerNight
  const depositAmount = Math.round(totalAmount * 0.3)

  const handleStartBooking = () => {
    if (nights < 1) {
      setError('Wybierz poprawną datę przyjazdu i wyjazdu (min. 1 noc).')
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

  return (
    <div id="rezerwacja">
      <div className="booking-panel-heading">
        <div>
          <p className="eyebrow">REZERWACJA ONLINE</p>
          <h2 id="booking-panel-title">Zarezerwuj pobyt</h2>
        </div>
        <span className="booking-price">
          <strong>{pricePerNight} zł</strong>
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
        <div className="mt-4 space-y-2.5 rounded-xl border border-stone-200/80 bg-stone-50/80 p-3.5 text-sm">
          <div className="flex items-center justify-between text-stone-700">
            <span>
              {nights} {nights === 1 ? 'noc' : nights < 5 ? 'noce' : 'nocy'} × {pricePerNight} zł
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
        disabled={nights < 1}
        className="booking-submit mt-4 w-full cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
      >
        Rezerwuję <ArrowRight aria-hidden="true" />
      </button>

      <p className="booking-note">
        <Check aria-hidden="true" /> Natychmiastowe potwierdzenie · Płatność Autopay
      </p>
    </div>
  )
}
