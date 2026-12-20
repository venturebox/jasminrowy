'use server'

import crypto from 'node:crypto'
import { getAvailabilityForDates } from '@/lib/availability-server'
import { getCatalogItemBySlug } from '@/lib/booking-catalog'
import { getPublicRoomTypeOverrideBySlug } from '@/lib/room-types-server'
import { createClient } from '@/lib/supabase/server'

export type CheckoutPaymentPlan = 'full' | 'deposit_30'
export type AutopayMethod = 'blik' | 'card' | 'transfer'

export interface PublicBookingInput {
  slug: string
  checkIn: string
  checkOut: string
  guestsCount: number
  guestFirstName: string
  guestLastName: string
  guestEmail: string
  guestPhone: string
  arrivalTime?: string
  bookingFor?: 'self' | 'other'
  notes?: string
  paymentPlan: CheckoutPaymentPlan
  paymentMethod: AutopayMethod
}

export interface PublicBookingResult {
  ok: boolean
  error?: string
  reservation?: {
    id: string
    autopayOrderId: string
    roomName: string
    checkIn: string
    checkOut: string
    nights: number
    guestsCount: number
    totalAmount: number
    paidAmount: number
    paymentPlan: CheckoutPaymentPlan
    paymentMethod: AutopayMethod
    guestName: string
    guestEmail: string
  }
}

function diffDaysIso(checkIn: string, checkOut: string): number {
  const start = Date.parse(`${checkIn}T00:00:00Z`)
  const end = Date.parse(`${checkOut}T00:00:00Z`)
  if (Number.isNaN(start) || Number.isNaN(end)) return 0
  return Math.round((end - start) / 86_400_000)
}

export async function createPublicBookingAction(
  input: PublicBookingInput,
): Promise<PublicBookingResult> {
  const [roomOverride, catalogItem] = await Promise.all([
    getPublicRoomTypeOverrideBySlug(input.slug),
    Promise.resolve(getCatalogItemBySlug(input.slug)),
  ])
  if (!roomOverride && !catalogItem) {
    return { ok: false, error: 'Wybrana oferta nie jest dostępna do rezerwacji online.' }
  }

  const targetSlug = roomOverride?.slug ?? catalogItem!.slug
  const targetRoomTypeId = roomOverride?.id ?? catalogItem!.roomTypeId

  const checkIn = input.checkIn.trim()
  const checkOut = input.checkOut.trim()
  const nights = diffDaysIso(checkIn, checkOut)
  if (nights < 1) {
    return { ok: false, error: 'Data wyjazdu musi być późniejsza niż data przyjazdu.' }
  }

  const maxGuests = roomOverride?.capacity ?? catalogItem?.maxGuests ?? 2
  const roomName = roomOverride?.name ?? catalogItem?.name ?? targetSlug

  const guestsCount = Number(input.guestsCount)
  if (!Number.isInteger(guestsCount) || guestsCount < 1 || guestsCount > maxGuests) {
    return {
      ok: false,
      error: `Liczba gości musi wynosić od 1 do ${maxGuests}.`,
    }
  }

  const guestFirstName = input.guestFirstName.trim()
  const guestLastName = input.guestLastName.trim()
  const guestName = `${guestFirstName} ${guestLastName}`.trim()
  const guestEmail = input.guestEmail.trim()
  const guestPhone = input.guestPhone.trim()
  if (guestFirstName.length < 2) {
    return { ok: false, error: 'Podaj imię gościa.' }
  }
  if (guestLastName.length < 2) {
    return { ok: false, error: 'Podaj nazwisko gościa.' }
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail)) {
    return { ok: false, error: 'Podaj poprawny adres e-mail.' }
  }
  if (guestPhone.replace(/\D/g, '').length < 7) {
    return { ok: false, error: 'Podaj poprawny numer telefonu.' }
  }

  const availabilityMap = await getAvailabilityForDates(checkIn, checkOut, targetSlug, 'website')
  const availability = availabilityMap[targetSlug]
  if (!availability || !availability.isBookable) {
    return {
      ok: false,
      error:
        availability?.statusMessage ??
        'Brak wolnych pokoi tego typu w wybranym terminie. Wybierz inne daty.',
    }
  }

  const totalAmount = availability.totalPrice
  const paidAmount =
    input.paymentPlan === 'deposit_30' ? Math.round(totalAmount * 0.3) : totalAmount
  const status = input.paymentPlan === 'deposit_30' ? 'deposit' : 'confirmed'
  const paymentStatus = input.paymentPlan === 'deposit_30' ? 'partial' : 'paid'
  const autopayOrderId = `AUTOPAY-${crypto.randomBytes(4).toString('hex').toUpperCase()}`
  const reservationId = crypto.randomUUID()

  const supabase = await createClient()

  const trimmedNotes = (input.notes ?? '').trim()
  const arrivalNote = input.arrivalTime ? `Planowany przyjazd: ${input.arrivalTime}` : ''
  const bookingForNote =
    input.bookingFor === 'other' ? 'Rezerwacja dla innej osoby' : ''
  const notesWithGateway = [
    arrivalNote,
    bookingForNote,
    trimmedNotes,
    `Rezerwacja WWW · Autopay: ${autopayOrderId}`,
  ]
    .filter(Boolean)
    .join(' | ')

  const { error: insertError } = await supabase.from('reservations').insert({
    id: reservationId,
    room_type_id: targetRoomTypeId,
    unit_id: null,
    unit_locked: false,
    source: 'website',
    guest_name: guestName,
    guest_email: guestEmail,
    guest_phone: guestPhone,
    guests_count: guestsCount,
    check_in: checkIn,
    check_out: checkOut,
    status,
    notes: notesWithGateway,
    total_amount: totalAmount,
    payment_status: paymentStatus,
    paid_amount: paidAmount,
    payment_method: input.paymentMethod,
    paid_at: new Date().toISOString(),
    autopay_order_id: autopayOrderId,
  })

  if (insertError) {
    return {
      ok: false,
      error: 'Nie udało się zapisać rezerwacji. Spróbuj ponownie za chwilę.',
    }
  }

  return {
    ok: true,
    reservation: {
      id: reservationId,
      autopayOrderId,
      roomName,
      checkIn,
      checkOut,
      nights,
      guestsCount,
      totalAmount,
      paidAmount,
      paymentPlan: input.paymentPlan,
      paymentMethod: input.paymentMethod,
      guestName,
      guestEmail,
    },
  }
}
