'use client'

import {
  ArrowRight,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  createPublicBookingAction,
  type AutopayMethod,
  type CheckoutPaymentPlan,
  type PublicBookingResult,
} from '@/app/(site)/apartament/[slug]/actions'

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

type CheckoutStep = 'closed' | 'details' | 'autopay' | 'success'

function diffNights(checkIn: string, checkOut: string): number {
  const start = Date.parse(`${checkIn}T00:00:00Z`)
  const end = Date.parse(`${checkOut}T00:00:00Z`)
  if (Number.isNaN(start) || Number.isNaN(end)) return 0
  return Math.max(0, Math.round((end - start) / 86_400_000))
}

function formatPlDate(iso: string): string {
  const [y, m, d] = iso.split('-')
  if (!y || !m || !d) return iso
  return `${d}.${m}.${y}`
}

const BANK_OPTIONS = ['mBank', 'PKO BP', 'ING', 'Santander', 'Pekao', 'Millennium']

export default function BookingCheckout({
  slug,
  roomName,
  pricePerNight,
  maxGuests,
  initialCheckIn,
  initialCheckOut,
  initialGuests,
  minDate,
}: BookingCheckoutProps) {
  const [checkIn, setCheckIn] = useState(initialCheckIn)
  const [checkOut, setCheckOut] = useState(initialCheckOut)
  const [guestsCount, setGuestsCount] = useState(initialGuests)
  const [paymentPlan, setPaymentPlan] = useState<CheckoutPaymentPlan>('full')

  const [step, setStep] = useState<CheckoutStep>('closed')
  const [guestName, setGuestName] = useState('')
  const [guestEmail, setGuestEmail] = useState('')
  const [guestPhone, setGuestPhone] = useState('')
  const [notes, setNotes] = useState('')
  const [acceptedTerms, setAcceptedTerms] = useState(true)

  const [paymentMethod, setPaymentMethod] = useState<AutopayMethod>('blik')
  const [blikCode, setBlikCode] = useState('742 910')
  const [selectedBank, setSelectedBank] = useState('mBank')

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmed, setConfirmed] = useState<PublicBookingResult['reservation'] | null>(null)

  const nights = useMemo(() => diffNights(checkIn, checkOut), [checkIn, checkOut])
  const totalAmount = nights * pricePerNight
  const depositAmount = Math.round(totalAmount * 0.3)
  const amountToPay = paymentPlan === 'deposit_30' ? depositAmount : totalAmount

  const openCheckout = () => {
    if (nights < 1) {
      setError('Wybierz poprawną datę przyjazdu i wyjazdu (min. 1 noc).')
      return
    }
    setError(null)
    setStep('details')
  }

  const handleDetailsSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (guestName.trim().length < 2) {
      setError('Podaj imię i nazwisko.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail.trim())) {
      setError('Podaj poprawny adres e-mail.')
      return
    }
    if (guestPhone.replace(/\D/g, '').length < 7) {
      setError('Podaj poprawny numer telefonu.')
      return
    }
    if (!acceptedTerms) {
      setError('Zaakceptuj regulamin rezerwacji.')
      return
    }
    setError(null)
    setStep('autopay')
  }

  const handleAutopayPay = async () => {
    if (paymentMethod === 'blik' && blikCode.replace(/\D/g, '').length !== 6) {
      setError('Wpisz 6-cyfrowy kod BLIK (makieta).')
      return
    }
    setError(null)
    setSubmitting(true)

    try {
      // Krótka symulacja autoryzacji w makiecie bramki Autopay
      await new Promise((resolve) => setTimeout(resolve, 650))

      const result = await createPublicBookingAction({
        slug,
        checkIn,
        checkOut,
        guestsCount,
        guestName,
        guestEmail,
        guestPhone,
        notes,
        paymentPlan,
        paymentMethod,
      })

      if (!result.ok || !result.reservation) {
        setError(result.error ?? 'Nie udało się dokończyć rezerwacji.')
        return
      }

      setConfirmed(result.reservation)
      setStep('success')
    } catch {
      setError('Wystąpił błąd połączenia. Spróbuj ponownie.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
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

        {error && step === 'closed' && (
          <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={openCheckout}
          disabled={nights < 1}
          className="booking-submit mt-4 w-full cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
        >
          Zarezerwuj i zapłać przez Autopay <ArrowRight aria-hidden="true" />
        </button>

        <p className="booking-note">
          <Check aria-hidden="true" /> Natychmiastowe potwierdzenie · Płatność Autopay
        </p>
      </div>

      {step !== 'closed' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="checkout-modal-title"
        >
          <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 text-stone-900 shadow-2xl">
            <button
              type="button"
              onClick={() => {
                if (!submitting) setStep('closed')
              }}
              aria-label="Zamknij okno rezerwacji"
              className="absolute top-4 right-4 grid h-8 w-8 place-items-center rounded-full border border-stone-200 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
            >
              <X className="h-4 w-4" />
            </button>

            {step === 'details' && (
              <form onSubmit={handleDetailsSubmit} className="space-y-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-amber-700">
                    Krok 1 z 2 · Dane gościa
                  </p>
                  <h3 id="checkout-modal-title" className="mt-1 font-serif text-2xl font-bold text-stone-900">
                    {roomName}
                  </h3>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-stone-500">
                    <CalendarDays className="h-3.5 w-3.5" />
                    {formatPlDate(checkIn)} – {formatPlDate(checkOut)} ({nights}{' '}
                    {nights === 1 ? 'noc' : nights < 5 ? 'noce' : 'nocy'}) · {guestsCount}{' '}
                    {guestsCount === 1 ? 'osoba' : 'osoby'}
                  </p>
                </div>

                <div className="space-y-3">
                  <label className="block text-xs font-semibold text-stone-700">
                    Imię i nazwisko *
                    <input
                      type="text"
                      required
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="np. Anna Kowalska"
                      className="mt-1 h-10 w-full rounded-lg border border-stone-300 px-3 text-sm font-normal text-stone-900 focus:border-emerald-800 focus:outline-none"
                    />
                  </label>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block text-xs font-semibold text-stone-700">
                      E-mail *
                      <input
                        type="email"
                        required
                        value={guestEmail}
                        onChange={(e) => setGuestEmail(e.target.value)}
                        placeholder="anna@example.pl"
                        className="mt-1 h-10 w-full rounded-lg border border-stone-300 px-3 text-sm font-normal text-stone-900 focus:border-emerald-800 focus:outline-none"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-stone-700">
                      Telefon *
                      <input
                        type="tel"
                        required
                        value={guestPhone}
                        onChange={(e) => setGuestPhone(e.target.value)}
                        placeholder="+48 500 000 000"
                        className="mt-1 h-10 w-full rounded-lg border border-stone-300 px-3 text-sm font-normal text-stone-900 focus:border-emerald-800 focus:outline-none"
                      />
                    </label>
                  </div>

                  <label className="block text-xs font-semibold text-stone-700">
                    Uwagi do pobytu (opcjonalnie)
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Np. planowana godzina przyjazdu, łóżeczko dziecięce..."
                      className="mt-1 w-full resize-none rounded-lg border border-stone-300 px-3 py-2 text-sm font-normal text-stone-900 focus:border-emerald-800 focus:outline-none"
                    />
                  </label>

                  <label className="flex items-start gap-2 text-xs text-stone-600">
                    <input
                      type="checkbox"
                      checked={acceptedTerms}
                      onChange={(e) => setAcceptedTerms(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-stone-300 accent-emerald-800"
                    />
                    <span>
                      Akceptuję warunki rezerwacji Pensjonatu Jaśmin Rowy oraz wyrażam zgodę na
                      przetwarzanie danych w celu realizacji pobytu.
                    </span>
                  </label>
                </div>

                {error && (
                  <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">
                    {error}
                  </p>
                )}

                <div className="flex items-center justify-between border-t border-stone-200 pt-4">
                  <div>
                    <span className="block text-[11px] text-stone-500">
                      {paymentPlan === 'deposit_30' ? 'Zaliczka 30% teraz' : 'Do zapłaty teraz'}
                    </span>
                    <strong className="text-lg font-bold tabular-nums text-stone-900">
                      {amountToPay} zł
                    </strong>
                  </div>
                  <button
                    type="submit"
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-emerald-900 px-5 text-sm font-semibold text-white transition hover:bg-emerald-800"
                  >
                    Przejdź do Autopay <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </form>
            )}

            {step === 'autopay' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-stone-200 pb-3 pr-8">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1 text-xs font-bold tracking-wide text-white">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Autopay
                    </span>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                      Makieta UI (demo)
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="block text-[10px] text-stone-500">Kwota płatności</span>
                    <strong className="text-base font-bold tabular-nums text-stone-900">
                      {amountToPay} zł
                    </strong>
                  </div>
                </div>

                <div>
                  <h3 id="checkout-modal-title" className="text-sm font-semibold text-stone-900">
                    Wybierz metodę płatności Autopay
                  </h3>
                  <p className="mt-0.5 text-xs text-stone-500">
                    Symulacja bramki płatniczej Autopay — brak realnego obciążenia rachunku.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('blik')}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition ${
                      paymentMethod === 'blik'
                        ? 'border-blue-600 bg-blue-50 text-blue-900 ring-2 ring-blue-600/20'
                        : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                    }`}
                  >
                    <Smartphone className="h-5 w-5" />
                    BLIK
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card')}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition ${
                      paymentMethod === 'card'
                        ? 'border-blue-600 bg-blue-50 text-blue-900 ring-2 ring-blue-600/20'
                        : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                    }`}
                  >
                    <CreditCard className="h-5 w-5" />
                    Karta
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('transfer')}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition ${
                      paymentMethod === 'transfer'
                        ? 'border-blue-600 bg-blue-50 text-blue-900 ring-2 ring-blue-600/20'
                        : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                    }`}
                  >
                    <Building2 className="h-5 w-5" />
                    Przelew
                  </button>
                </div>

                {paymentMethod === 'blik' && (
                  <div className="rounded-xl border border-stone-200 bg-stone-50 p-3.5">
                    <label className="block text-xs font-semibold text-stone-700">
                      Kod BLIK (6 cyfr — makieta)
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={7}
                        value={blikCode}
                        onChange={(e) => setBlikCode(e.target.value)}
                        className="mt-1.5 h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-center text-base font-bold tracking-[0.25em] text-stone-900 tabular-nums focus:border-blue-600 focus:outline-none"
                      />
                    </label>
                  </div>
                )}

                {paymentMethod === 'card' && (
                  <div className="rounded-xl border border-stone-200 bg-stone-50 p-3.5 text-xs text-stone-700">
                    <div className="flex items-center justify-between font-semibold">
                      <span>Karta testowa Visa / Mastercard</span>
                      <span className="font-mono">•••• 4242</span>
                    </div>
                    <p className="mt-1 text-stone-500">Ważność 12/28 · CVC ••• (makieta Autopay)</p>
                  </div>
                )}

                {paymentMethod === 'transfer' && (
                  <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-stone-200 bg-stone-50 p-3">
                    {BANK_OPTIONS.map((bank) => (
                      <button
                        key={bank}
                        type="button"
                        onClick={() => setSelectedBank(bank)}
                        className={`rounded-lg border px-2 py-2 text-xs font-medium transition ${
                          selectedBank === bank
                            ? 'border-blue-600 bg-white text-blue-900 shadow-xs'
                            : 'border-stone-200 bg-white/70 text-stone-600 hover:bg-white'
                        }`}
                      >
                        {bank}
                      </button>
                    ))}
                  </div>
                )}

                {error && (
                  <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">
                    {error}
                  </p>
                )}

                <div className="flex items-center justify-between gap-3 border-t border-stone-200 pt-4">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setError(null)
                      setStep('details')
                    }}
                    className="h-10 rounded-full border border-stone-300 px-4 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50"
                  >
                    Wróć
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleAutopayPay}
                    className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-blue-600 px-5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Autoryzacja Autopay...
                      </>
                    ) : (
                      <>
                        <Lock className="h-4 w-4" />
                        Zapłać {amountToPay} zł przez Autopay
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {step === 'success' && confirmed && (
              <div className="space-y-4 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-800">
                  <CheckCircle2 className="h-7 w-7" />
                </div>
                <div>
                  <h3 id="checkout-modal-title" className="font-serif text-2xl font-bold text-stone-900">
                    Rezerwacja potwierdzona!
                  </h3>
                  <p className="mt-1 text-xs text-stone-600">
                    Zapisaliśmy Twoją rezerwację w systemie Pensjonatu Jaśmin Rowy.
                  </p>
                </div>

                <div className="space-y-2 rounded-xl border border-stone-200 bg-stone-50 p-4 text-left text-xs">
                  <div className="flex justify-between">
                    <span className="text-stone-500">Numer rezerwacji:</span>
                    <strong className="font-mono text-stone-900">
                      {confirmed.id.slice(0, 8).toUpperCase()}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-500">Transakcja Autopay:</span>
                    <strong className="font-mono text-blue-700">{confirmed.autopayOrderId}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-500">Oferta:</span>
                    <strong className="text-stone-900">{confirmed.roomName}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-500">Termin:</span>
                    <strong className="tabular-nums text-stone-900">
                      {formatPlDate(confirmed.checkIn)} – {formatPlDate(confirmed.checkOut)}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-500">Opłacono:</span>
                    <strong className="tabular-nums text-emerald-800">
                      {confirmed.paidAmount} zł (z {confirmed.totalAmount} zł)
                    </strong>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setStep('closed')}
                  className="inline-flex h-10 w-full items-center justify-center rounded-full bg-emerald-900 text-sm font-semibold text-white hover:bg-emerald-800"
                >
                  Zamknij
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
