import { NextResponse } from 'next/server'
import { getAvailabilityForDates } from '@/lib/availability-server'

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

  if (!isIsoDate(checkIn) || !isIsoDate(checkOut) || checkOut <= checkIn) {
    return NextResponse.json(
      { error: 'Nieprawidłowy zakres dat (wymagany format YYYY-MM-DD, wyjazd > przyjazd).' },
      { status: 400 },
    )
  }

  try {
    const availability = await getAvailabilityForDates(checkIn, checkOut, slug)
    return NextResponse.json({ availability })
  } catch {
    return NextResponse.json(
      { error: 'Nie udało się sprawdzić dostępności pokoi.' },
      { status: 500 },
    )
  }
}
