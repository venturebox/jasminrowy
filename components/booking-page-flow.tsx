'use client'

import Image from 'next/image'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Info,
  Loader2,
  Lock,
  MapPin,
  Pencil,
  Ruler,
  ShieldCheck,
  Smartphone,
  Users,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  createPublicBookingAction,
  type AutopayMethod,
  type CheckoutPaymentPlan,
  type PublicBookingResult,
} from '@/app/(site)/apartament/[slug]/actions'
import AddToCalendar from '@/components/add-to-calendar'

interface BookingPageFlowProps {
  slug: string
  roomName: string
  roomDetail: string
  roomImage: string
  roomImageAlt: string
  beds: string
  size: string
  pricePerNight: number
  checkIn: string
  checkOut: string
  guestsCount: number
  initialPlan: CheckoutPaymentPlan
  backHref: string
}

type CheckoutStep = 'details' | 'payment' | 'success'

const BANK_OPTIONS = ['mBank', 'PKO BP', 'ING', 'Santander', 'Pekao', 'Millennium']

const ARRIVAL_OPTIONS = [
  'Nie wiem jeszcze',
  '15:00 – 16:00',
  '16:00 – 17:00',
  '17:00 – 18:00',
  '18:00 – 19:00',
  '19:00 – 20:00',
  '20:00 – 21:00',
  'Później niż 21:00',
]

function diffNights(checkIn: string, checkOut: string): number {
  const start = Date.parse(`${checkIn}T00:00:00Z`)
  const end = Date.parse(`${checkOut}T00:00:00Z`)
  if (Number.isNaN(start) || Number.isNaN(end)) return 0
  return Math.max(0, Math.round((end - start) / 86_400_000))
}

function formatPlDateLong(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('pl-PL', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

function formatPlDateShort(iso: string): string {
  const [y, m, d] = iso.split('-')
  if (!y || !m || !d) return iso
  return `${d}.${m}.${y}`
}

export default function BookingPageFlow({
  slug,
  roomName,
  roomDetail,
  roomImage,
  roomImageAlt,
  beds,
  size,
  pricePerNight,
  checkIn,
  checkOut,
  guestsCount,
  initialPlan,
  backHref,
}: BookingPageFlowProps) {
  const [step, setStep] = useState<CheckoutStep>('details')
  const [paymentPlan, setPaymentPlan] = useState<CheckoutPaymentPlan>(initialPlan)

  const [guestFirstName, setGuestFirstName] = useState('')
  const [guestLastName, setGuestLastName] = useState('')
  const [guestEmail, setGuestEmail] = useState('')
  const [guestPhone, setGuestPhone] = useState('')
  const [bookingFor, setBookingFor] = useState<'self' | 'other'>('self')
  const [arrivalTime, setArrivalTime] = useState('Nie wiem jeszcze')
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
  const remainingAmount = totalAmount - amountToPay

  const handleDetailsSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (guestFirstName.trim().length < 2) {
      setError('Podaj imię gościa (min. 2 znaki).')
      return
    }
    if (guestLastName.trim().length < 2) {
      setError('Podaj nazwisko gościa (min. 2 znaki).')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail.trim())) {
      setError('Podaj poprawny adres e-mail.')
      return
    }
    if (guestPhone.replace(/\D/g, '').length < 7) {
      setError('Podaj poprawny numer telefonu (min. 7 cyfr).')
      return
    }
    if (!acceptedTerms) {
      setError('Zaakceptuj warunki rezerwacji oraz zgodę na przetwarzanie danych.')
      return
    }
    setError(null)
    setStep('payment')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleAutopayPay = async () => {
    if (paymentMethod === 'blik' && blikCode.replace(/\D/g, '').length !== 6) {
      setError('Wpisz 6-cyfrowy kod BLIK.')
      return
    }
    setError(null)
    setSubmitting(true)

    try {
      await new Promise((resolve) => setTimeout(resolve, 650))

      const result = await createPublicBookingAction({
        slug,
        checkIn,
        checkOut,
        guestsCount,
        guestFirstName,
        guestLastName,
        guestEmail,
        guestPhone,
        arrivalTime: arrivalTime === 'Nie wiem jeszcze' ? undefined : arrivalTime,
        bookingFor,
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
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch {
      setError('Wystąpił błąd połączenia. Spróbuj ponownie.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Booking.com-style 3-step progress bar */}
      <nav aria-label="Etapy rezerwacji" className="rounded-xl border border-stone-200 bg-white px-4 py-3.5 shadow-xs sm:px-6">
        <ol className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
          <li className="flex items-center gap-2.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-800 text-white">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <Link href={backHref} className="font-semibold text-stone-900 hover:text-emerald-800 hover:underline">
              Twój wybór
            </Link>
          </li>

          <li aria-hidden="true" className="hidden h-px flex-1 bg-stone-200 sm:block" />

          <li className="flex items-center gap-2.5">
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                step === 'details'
                  ? 'bg-emerald-900 text-white ring-4 ring-emerald-900/15'
                  : 'bg-emerald-800 text-white'
              }`}
            >
              {step === 'details' ? '2' : <Check className="h-3.5 w-3.5" aria-hidden="true" />}
            </span>
            <span className={step === 'details' ? 'font-bold text-stone-950' : 'font-semibold text-stone-800'}>
              Twoje dane
            </span>
          </li>

          <li aria-hidden="true" className="hidden h-px flex-1 bg-stone-200 sm:block" />

          <li className="flex items-center gap-2.5">
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                step === 'payment'
                  ? 'bg-emerald-900 text-white ring-4 ring-emerald-900/15'
                  : step === 'success'
                    ? 'bg-emerald-800 text-white'
                    : 'border border-stone-300 bg-stone-50 text-stone-500'
              }`}
            >
              {step === 'success' ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : '3'}
            </span>
            <span
              className={
                step === 'payment'
                  ? 'font-bold text-stone-950'
                  : step === 'success'
                    ? 'font-semibold text-stone-800'
                    : 'font-medium text-stone-500'
              }
            >
              Płatność
            </span>
          </li>
        </ol>
      </nav>

      {/* Main 2-column Booking.com layout */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[350px_minmax(0,1fr)] lg:gap-8">
        {/* LEFT COLUMN: Sticky summary sidebar (compact unified card on mobile) */}
        <aside className="divide-y divide-stone-200 overflow-hidden rounded-xl border border-stone-200 bg-white lg:sticky lg:top-6 lg:space-y-4 lg:divide-y-0 lg:overflow-visible lg:rounded-none lg:border-0 lg:bg-transparent">
          {/* Property summary */}
          <div className="lg:overflow-hidden lg:rounded-xl lg:border lg:border-stone-200 lg:bg-white lg:shadow-xs">
            <div className="relative hidden h-40 w-full bg-stone-200 lg:block">
              <Image
                src={roomImage}
                alt={roomImageAlt}
                fill
                sizes="(max-width: 1024px) 100vw, 350px"
                className="object-cover"
              />
            </div>

            <div className="flex items-start gap-3.5 p-4 lg:block lg:space-y-2">
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-stone-200 lg:hidden">
                <Image
                  src={roomImage}
                  alt={roomImageAlt}
                  fill
                  sizes="56px"
                  className="object-cover"
                />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5 lg:space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-widest text-amber-700">
                  Pensjonat Jaśmin · Rowy
                </p>
                <h2 className="font-serif text-lg font-bold leading-snug text-stone-900">{roomName}</h2>
                <p className="hidden items-start gap-1.5 text-xs text-stone-600 lg:flex">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-stone-400" aria-hidden="true" />
                  {roomDetail}
                </p>
                <div className="flex flex-wrap gap-x-3 gap-y-1 pt-0.5 text-[11px] text-stone-600 lg:border-t lg:border-stone-100 lg:pt-2.5">
                  <span className="inline-flex items-center gap-1">
                    <BedDouble className="h-3.5 w-3.5 text-stone-400" aria-hidden="true" />
                    {beds}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Ruler className="h-3.5 w-3.5 text-stone-400" aria-hidden="true" />
                    {size}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="h-3.5 w-3.5 text-stone-400" aria-hidden="true" />
                    {guestsCount} {guestsCount === 1 ? 'osoba' : 'osoby'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Stay details */}
          <div className="p-4 lg:rounded-xl lg:border lg:border-stone-200 lg:bg-white lg:shadow-xs">
            <h3 className="text-sm font-bold text-stone-900">Szczegóły Twojej rezerwacji</h3>

            <div className="mt-3 grid grid-cols-2 gap-3 border-b border-stone-200 pb-3 text-xs">
              <div>
                <span className="block text-stone-500">Zameldowanie</span>
                <strong className="mt-0.5 block text-stone-900">{formatPlDateLong(checkIn)}</strong>
                <span className="text-[11px] text-stone-500">od 15:00</span>
              </div>
              <div className="border-l border-stone-200 pl-3">
                <span className="block text-stone-500">Wymeldowanie</span>
                <strong className="mt-0.5 block text-stone-900">{formatPlDateLong(checkOut)}</strong>
                <span className="text-[11px] text-stone-500">do 10:00</span>
              </div>
            </div>

            <div className="mt-3 space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-stone-700">
                <span>Całkowita długość pobytu:</span>
                <strong className="text-stone-900">
                  {nights} {nights === 1 ? 'noc' : nights < 5 ? 'noce' : 'nocy'}
                </strong>
              </div>
              <div className="flex items-center justify-between text-stone-700">
                <span>Liczba gości:</span>
                <strong className="text-stone-900">
                  {guestsCount} {guestsCount === 1 ? 'osoba' : 'osoby'}
                </strong>
              </div>
            </div>

            {step !== 'success' && (
              <div className="mt-3 border-t border-stone-100 pt-3">
                <Link
                  href={backHref}
                  className="text-xs font-semibold text-emerald-800 hover:underline"
                >
                  Zmień daty lub liczbę osób
                </Link>
              </div>
            )}
          </div>

          {/* Price summary */}
          <div className="p-4 lg:rounded-xl lg:border lg:border-stone-200 lg:bg-white lg:shadow-xs">
            <h3 className="text-sm font-bold text-stone-900">Podsumowanie ceny</h3>

            <div className="mt-3 space-y-2 text-xs text-stone-700">
              <div className="flex items-center justify-between">
                <span>
                  {nights} {nights === 1 ? 'noc' : nights < 5 ? 'noce' : 'nocy'} × {pricePerNight} zł
                </span>
                <span className="font-semibold tabular-nums text-stone-900">{totalAmount} zł</span>
              </div>

              {step !== 'success' && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setPaymentPlan('full')}
                    className={`rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                      paymentPlan === 'full'
                        ? 'border-emerald-800 bg-emerald-800 text-white'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-stone-300'
                    }`}
                  >
                    <div className="font-semibold">Całość (100%)</div>
                    <div className="tabular-nums opacity-85">{totalAmount} zł</div>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setPaymentPlan('deposit_30')}
                    className={`rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                      paymentPlan === 'deposit_30'
                        ? 'border-emerald-800 bg-emerald-800 text-white'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-stone-300'
                    }`}
                  >
                    <div className="font-semibold">Zaliczka (30%)</div>
                    <div className="tabular-nums opacity-85">{depositAmount} zł</div>
                  </button>
                </div>
              )}
            </div>

            <div className="mt-3 rounded-lg bg-emerald-50/80 p-3">
              <div className="flex items-baseline justify-between">
                <span className="text-xs font-semibold text-emerald-950">
                  {paymentPlan === 'deposit_30' ? 'Zaliczka do zapłaty teraz' : 'Do zapłaty teraz'}
                </span>
                <strong className="text-xl font-bold tabular-nums text-emerald-950">
                  {amountToPay} zł
                </strong>
              </div>
              {remainingAmount > 0 && (
                <p className="mt-1 text-[11px] text-emerald-900/80">
                  Pozostałe <strong>{remainingAmount} zł</strong> płatne na miejscu przy zameldowaniu.
                </p>
              )}
            </div>

            <ul className="mt-3 space-y-1.5 text-[11px] text-stone-600">
              <li className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                Natychmiastowe potwierdzenie rezerwacji
              </li>
              <li className="flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                Brak ukrytych opłat rezerwacyjnych
              </li>
              <li className="flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                Bezpieczna płatność online Autopay
              </li>
            </ul>
          </div>
        </aside>

        {/* RIGHT COLUMN: Main checkout form / payment / confirmation */}
        <section className="space-y-5">
          {step === 'details' && (
            <form onSubmit={handleDetailsSubmit} className="space-y-5" noValidate>
              {/* Card 1: Guest details */}
              <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6">
                <div className="border-b border-stone-100 pb-4">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-amber-700">
                    Krok 2 z 3 · Twoje dane
                  </p>
                  <h1 className="mt-1 font-serif text-2xl font-bold text-stone-900">
                    Wpisz swoje dane
                  </h1>
                  <p className="mt-1 text-xs text-stone-500">
                    Pola oznaczone gwiazdką (*) są wymagane do potwierdzenia rezerwacji.
                  </p>
                </div>

                <div className="mt-5 space-y-4">
                  {/* Separate First Name & Last Name (Booking.com standard) */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block text-xs font-semibold text-stone-800">
                      Imię *
                      <input
                        type="text"
                        required
                        autoComplete="given-name"
                        value={guestFirstName}
                        onChange={(e) => setGuestFirstName(e.target.value)}
                        placeholder="np. Anna"
                        className="mt-1.5 h-11 w-full rounded-lg border border-stone-300 bg-white px-3.5 text-sm font-normal text-stone-900 transition focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/15"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-stone-800">
                      Nazwisko *
                      <input
                        type="text"
                        required
                        autoComplete="family-name"
                        value={guestLastName}
                        onChange={(e) => setGuestLastName(e.target.value)}
                        placeholder="np. Kowalska"
                        className="mt-1.5 h-11 w-full rounded-lg border border-stone-300 bg-white px-3.5 text-sm font-normal text-stone-900 transition focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/15"
                      />
                    </label>
                  </div>

                  {/* Email & Phone */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-stone-800">
                        Adres e-mail *
                        <input
                          type="email"
                          required
                          autoComplete="email"
                          value={guestEmail}
                          onChange={(e) => setGuestEmail(e.target.value)}
                          placeholder="anna.kowalska@poczta.pl"
                          className="mt-1.5 h-11 w-full rounded-lg border border-stone-300 bg-white px-3.5 text-sm font-normal text-stone-900 transition focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/15"
                        />
                      </label>
                      <p className="mt-1 text-[11px] text-stone-500">
                        Na ten adres wyślemy potwierdzenie rezerwacji.
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-800">
                        Numer telefonu *
                        <input
                          type="tel"
                          required
                          autoComplete="tel"
                          value={guestPhone}
                          onChange={(e) => setGuestPhone(e.target.value)}
                          placeholder="+48 500 000 000"
                          className="mt-1.5 h-11 w-full rounded-lg border border-stone-300 bg-white px-3.5 text-sm font-normal text-stone-900 transition focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/15"
                        />
                      </label>
                      <p className="mt-1 text-[11px] text-stone-500">
                        Potrzebny obiektowi w razie pilnego kontaktu przed przyjazdem.
                      </p>
                    </div>
                  </div>

                  {/* Who are you booking for? */}
                  <fieldset className="pt-1">
                    <legend className="text-xs font-semibold text-stone-800">
                      Dla kogo dokonujesz rezerwacji?
                    </legend>
                    <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <label
                        className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs font-medium transition ${
                          bookingFor === 'self'
                            ? 'border-emerald-800 bg-emerald-50/70 text-emerald-950'
                            : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="bookingFor"
                          value="self"
                          checked={bookingFor === 'self'}
                          onChange={() => setBookingFor('self')}
                          className="accent-emerald-800"
                        />
                        Jestem głównym gościem
                      </label>
                      <label
                        className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs font-medium transition ${
                          bookingFor === 'other'
                            ? 'border-emerald-800 bg-emerald-50/70 text-emerald-950'
                            : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="bookingFor"
                          value="other"
                          checked={bookingFor === 'other'}
                          onChange={() => setBookingFor('other')}
                          className="accent-emerald-800"
                        />
                        Rezerwuję dla kogoś innego
                      </label>
                    </div>
                  </fieldset>
                </div>
              </div>

              {/* Card 2: Arrival time & Special requests */}
              <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6">
                <h2 className="font-serif text-xl font-bold text-stone-900">
                  Godzina przyjazdu i życzenia specjalne
                </h2>

                <div className="mt-4 space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-stone-800">
                      Planowana godzina przyjazdu (opcjonalnie)
                      <div className="relative mt-1.5">
                        <Clock
                          className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-400"
                          aria-hidden="true"
                        />
                        <select
                          value={arrivalTime}
                          onChange={(e) => setArrivalTime(e.target.value)}
                          className="h-11 w-full rounded-lg border border-stone-300 bg-white pr-3.5 pl-10 text-sm font-normal text-stone-900 transition focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/15"
                        >
                          {ARRIVAL_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                    </label>
                    <p className="mt-1 text-[11px] text-stone-500">
                      Zameldowanie odbywa się od godz. 15:00. Godzina odpowiada strefie czasowej
                      obiektu (Rowy).
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-stone-800">
                      Specjalne życzenia (opcjonalnie)
                      <textarea
                        rows={3}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Np. łóżeczko dziecięce, cichy pokój od strony ogrodu, informacja o przyjeździe ze zwierzęciem..."
                        className="mt-1.5 w-full resize-y rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm font-normal text-stone-900 transition focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/15"
                      />
                    </label>
                    <p className="mt-1 text-[11px] text-stone-500">
                      Specjalne życzenia nie są gwarantowane, ale dołożymy wszelkich starań, aby je
                      spełnić.
                    </p>
                  </div>
                </div>
              </div>

              {/* Card 3: Terms & Continue */}
              <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6">
                <label className="flex cursor-pointer items-start gap-3 text-xs leading-relaxed text-stone-700">
                  <input
                    type="checkbox"
                    checked={acceptedTerms}
                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-stone-300 accent-emerald-800"
                  />
                  <span>
                    Akceptuję{' '}
                    <Link
                      href="/regulamin"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="font-semibold text-emerald-900 underline underline-offset-2 hover:text-emerald-700"
                    >
                      regulamin i warunki rezerwacji
                    </Link>{' '}
                    Pensjonatu Jaśmin Rowy oraz akceptuję{' '}
                    <Link
                      href="/polityka-prywatnosci"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="font-semibold text-emerald-900 underline underline-offset-2 hover:text-emerald-700"
                    >
                      politykę prywatności
                    </Link>{' '}
                    i wyrażam zgodę na przetwarzanie moich danych osobowych w celu realizacji pobytu.
                  </span>
                </label>

                {error && (
                  <p
                    className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
                    role="alert"
                  >
                    {error}
                  </p>
                )}

                <div className="mt-5 flex flex-col-reverse items-stretch justify-between gap-3 border-t border-stone-100 pt-4 sm:flex-row sm:items-center">
                  <Link
                    href={backHref}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-stone-300 px-5 text-xs font-semibold text-stone-700 transition hover:bg-stone-50"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Wróć do apartamentu
                  </Link>
                  <button
                    type="submit"
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-emerald-900 px-7 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800"
                  >
                    Dalej: Ostatni krok
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </form>
          )}

          {step === 'payment' && (
            <div className="space-y-5">
              {/* Guest summary card with Edit button */}
              <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-800">
                      Sprawdź swoje dane
                    </p>
                    <h2 className="mt-1 font-serif text-xl font-bold text-stone-900">
                      {guestFirstName} {guestLastName}
                    </h2>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setError(null)
                      setStep('details')
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 px-3.5 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-50 disabled:opacity-50"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edytuj dane
                  </button>
                </div>

                <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-stone-100 pt-4 text-xs sm:grid-cols-3">
                  <div>
                    <dt className="text-stone-500">E-mail</dt>
                    <dd className="mt-0.5 font-semibold text-stone-900">{guestEmail}</dd>
                  </div>
                  <div>
                    <dt className="text-stone-500">Telefon</dt>
                    <dd className="mt-0.5 font-semibold text-stone-900">{guestPhone}</dd>
                  </div>
                  <div>
                    <dt className="text-stone-500">Planowany przyjazd</dt>
                    <dd className="mt-0.5 font-semibold text-stone-900">{arrivalTime}</dd>
                  </div>
                </dl>
                {notes.trim() && (
                  <p className="mt-3 rounded-lg bg-stone-50 px-3 py-2 text-xs text-stone-600">
                    <strong className="text-stone-800">Życzenia specjalne:</strong> {notes}
                  </p>
                )}
              </div>

              {/* Autopay payment card (inline on page, not modal) */}
              <div className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-widest text-amber-700">
                      Krok 3 z 3 · Płatność
                    </p>
                    <h1 className="mt-1 font-serif text-2xl font-bold text-stone-900">
                      Wybierz metodę płatności
                    </h1>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-900 px-2.5 py-1 text-xs font-bold tracking-wide text-white">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Autopay
                  </span>
                </div>

                <p className="mt-3 text-xs text-stone-500">
                  Bezpieczna płatność online obsługiwana przez Autopay.
                </p>

                <div className="mt-4 grid grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('blik')}
                    className={`flex flex-col items-center gap-2 rounded-xl border p-3.5 text-xs font-semibold transition ${
                      paymentMethod === 'blik'
                        ? 'border-emerald-800 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-800/15'
                        : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                    }`}
                  >
                    <Smartphone className="h-5 w-5" aria-hidden="true" />
                    BLIK
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('card')}
                    className={`flex flex-col items-center gap-2 rounded-xl border p-3.5 text-xs font-semibold transition ${
                      paymentMethod === 'card'
                        ? 'border-emerald-800 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-800/15'
                        : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                    }`}
                  >
                    <CreditCard className="h-5 w-5" aria-hidden="true" />
                    Karta
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('transfer')}
                    className={`flex flex-col items-center gap-2 rounded-xl border p-3.5 text-xs font-semibold transition ${
                      paymentMethod === 'transfer'
                        ? 'border-emerald-800 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-800/15'
                        : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                    }`}
                  >
                    <Building2 className="h-5 w-5" aria-hidden="true" />
                    Przelew
                  </button>
                </div>

                {paymentMethod === 'blik' && (
                  <div className="mt-4 rounded-xl border border-stone-200 bg-stone-50 p-4">
                    <label className="block text-xs font-semibold text-stone-700">
                      Kod BLIK (6 cyfr)
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={7}
                        value={blikCode}
                        onChange={(e) => setBlikCode(e.target.value)}
                        className="mt-1.5 h-11 w-full max-w-xs rounded-lg border border-stone-300 bg-white px-3 text-center text-base font-bold tracking-[0.25em] text-stone-900 tabular-nums focus:border-emerald-800 focus:outline-none"
                      />
                    </label>
                  </div>
                )}

                {paymentMethod === 'card' && (
                  <div className="mt-4 rounded-xl border border-stone-200 bg-stone-50 p-4 text-xs text-stone-700">
                    <div className="flex items-center justify-between font-semibold">
                      <span>Karta płatnicza Visa / Mastercard</span>
                      <span className="font-mono">•••• 4242</span>
                    </div>
                    <p className="mt-1 text-stone-500">
                      Ważność 12/28 · CVC ••• · Płatność kartą Autopay
                    </p>
                  </div>
                )}

                {paymentMethod === 'transfer' && (
                  <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-stone-200 bg-stone-50 p-3.5 sm:grid-cols-3">
                    {BANK_OPTIONS.map((bank) => (
                      <button
                        key={bank}
                        type="button"
                        onClick={() => setSelectedBank(bank)}
                        className={`min-h-[44px] rounded-lg border px-3 py-2.5 text-xs font-medium transition ${
                          selectedBank === bank
                            ? 'border-emerald-800 bg-emerald-50 text-emerald-950'
                            : 'border-stone-200 bg-white/70 text-stone-600 hover:bg-white'
                        }`}
                      >
                        {bank}
                      </button>
                    ))}
                  </div>
                )}

                {error && (
                  <p
                    className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
                    role="alert"
                  >
                    {error}
                  </p>
                )}

                <div className="mt-6 flex flex-col-reverse items-stretch justify-between gap-3 border-t border-stone-100 pt-4 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => {
                      setError(null)
                      setStep('details')
                    }}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-stone-300 px-5 text-xs font-semibold text-stone-700 transition hover:bg-stone-50 disabled:opacity-50"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Wróć do danych
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleAutopayPay}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-emerald-900 px-7 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Autoryzacja Autopay...
                      </>
                    ) : (
                      <>
                        <Lock className="h-4 w-4" aria-hidden="true" />
                        Zarezerwuj i zapłać {amountToPay} zł
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 'success' && confirmed && (
            <div className="rounded-xl border border-emerald-200 bg-white p-6 shadow-xs sm:p-8">
              <div className="flex flex-col items-start gap-4 border-b border-stone-100 pb-6 sm:flex-row sm:items-center">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800">
                  <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-800">
                    Potwierdzenie rezerwacji
                  </p>
                  <h1 className="mt-0.5 font-serif text-2xl font-bold text-stone-900 sm:text-3xl">
                    Dziękujemy, {guestFirstName}! Twoja rezerwacja jest potwierdzona.
                  </h1>
                  <p className="mt-1 text-xs text-stone-600">
                    Potwierdzenie zostało zapisane dla adresu{' '}
                    <strong className="text-stone-900">{confirmed.guestEmail}</strong>.
                  </p>
                </div>
              </div>

              <dl className="mt-6 grid grid-cols-1 gap-4 rounded-xl border border-stone-200 bg-stone-50 p-4 text-xs sm:grid-cols-2">
                <div>
                  <dt className="text-stone-500">Numer rezerwacji</dt>
                  <dd className="mt-0.5 font-mono text-sm font-bold text-stone-900">
                    {confirmed.id.slice(0, 8).toUpperCase()}
                  </dd>
                </div>
                <div>
                  <dt className="text-stone-500">Transakcja Autopay</dt>
                  <dd className="mt-0.5 font-mono text-sm font-bold text-emerald-900">
                    {confirmed.autopayOrderId}
                  </dd>
                </div>
                <div>
                  <dt className="text-stone-500">Gość</dt>
                  <dd className="mt-0.5 font-semibold text-stone-900">{confirmed.guestName}</dd>
                </div>
                <div>
                  <dt className="text-stone-500">Oferta</dt>
                  <dd className="mt-0.5 font-semibold text-stone-900">{confirmed.roomName}</dd>
                </div>
                <div>
                  <dt className="text-stone-500">Termin pobytu</dt>
                  <dd className="mt-0.5 flex items-center gap-1.5 font-semibold tabular-nums text-stone-900">
                    <CalendarDays className="h-3.5 w-3.5 text-stone-400" aria-hidden="true" />
                    {formatPlDateShort(confirmed.checkIn)} – {formatPlDateShort(confirmed.checkOut)}
                  </dd>
                </div>
                <div>
                  <dt className="text-stone-500">Opłacono</dt>
                  <dd className="mt-0.5 font-bold tabular-nums text-emerald-800">
                    {confirmed.paidAmount} zł (z {confirmed.totalAmount} zł)
                  </dd>
                </div>
              </dl>

              <AddToCalendar
                reservationId={confirmed.id}
                roomName={confirmed.roomName}
                guestName={confirmed.guestName}
                guestsCount={guestsCount}
                checkIn={confirmed.checkIn}
                checkOut={confirmed.checkOut}
                paidAmount={confirmed.paidAmount}
                totalAmount={confirmed.totalAmount}
              />

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href={`/apartament/${slug}`}
                  className="inline-flex h-11 items-center justify-center rounded-full bg-emerald-900 px-6 text-sm font-semibold text-white transition hover:bg-emerald-800"
                >
                  Wróć do strony apartamentu
                </Link>
                <Link
                  href="/"
                  className="inline-flex h-11 items-center justify-center rounded-full border border-stone-300 px-6 text-sm font-semibold text-stone-700 transition hover:bg-stone-50"
                >
                  Strona główna Pensjonatu Jaśmin
                </Link>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
