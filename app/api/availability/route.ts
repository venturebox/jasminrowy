import { NextResponse } from 'next/server'
import { getAvailabilityForDates } from '@/lib/availability-server'
import type { ReservationSource } from '@/src/types/schedule'

const ALLOWED_SOURCES = new Set<ReservationSource>([
  'direct',
  'website',
  'booking_com',
  'beds24',
  'other',
])

function isIsoDate(value: string | null): value is string {
  return Boolean(
    value &&
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      !Number.isNaN(Date.parse(`${value}T00:00:00Z`)),
  )
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const checkIn = searchParams.get('checkIn')
  const checkOut = searchParams.get('checkOut')
  const slug = searchParams.get('slug') ?? undefined
  const rawSource = searchParams.get('source')
  const bookingSource: ReservationSource =
    rawSource && ALLOWED_SOURCES.has(rawSource as ReservationSource)
      ? (rawSource as ReservationSource)
      : 'website'

  if (!isIsoDate(checkIn) || !isIsoDate(checkOut) || checkOut <= checkIn) {
    return NextResponse.json(
      { error: 'Nieprawidłowy zakres dat (wymagany format YYYY-MM-DD, wyjazd > przyjazd).' },
      { status: 400 },
    )
  }

  try {
    const availability = await getAvailabilityForDates(checkIn, checkOut, slug, bookingSource)
    return NextResponse.json({ availability })
  } catch {
    return NextResponse.json(
      { error: 'Nie udało się sprawdzić dostępności pokoi.' },
      { status: 500 },
    )
  }
}
