import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ShieldCheck, Waves } from 'lucide-react'
import BookingPageFlow from '@/components/booking-page-flow'
import type { CheckoutPaymentPlan } from '@/app/(site)/apartament/[slug]/actions'
import { getAvailabilityForDates } from '@/lib/availability-server'
import { getCatalogItemBySlug } from '@/lib/booking-catalog'
import { cms } from '@/lib/cms'
import { getRoomPhotosForType } from '@/lib/room-photos-server'
import { getPublicRoomTypeOverrideBySlug } from '@/lib/room-types-server'

function dateValue(daysFromNow: number) {
  const date = new Date()
  date.setDate(date.getDate() + daysFromNow)
  return date.toISOString().slice(0, 10)
}

function isDate(value: string | undefined): value is string {
  return Boolean(
    value &&
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      !Number.isNaN(Date.parse(`${value}T00:00:00Z`)),
  )
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const [apartment, roomOverride] = await Promise.all([
    cms.getEntry('apartments', slug),
    getPublicRoomTypeOverrideBySlug(slug),
  ])

  if (!apartment || apartment.data.status !== 'published') {
    return { title: 'Rezerwacja | Apartamenty Jaśmin Rowy' }
  }

  const titleName = roomOverride?.name ?? apartment.data.name

  return {
    title: `Rezerwacja: ${titleName} | Apartamenty Jaśmin Rowy`,
    description: `Dokończ rezerwację pobytu w ${titleName} w Pensjonacie Jaśmin w Rowach.`,
  }
}

export default async function ApartmentBookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{
    checkIn?: string
    checkOut?: string
    guests?: string
    plan?: string
  }>
}) {
  const [{ slug }, search] = await Promise.all([params, searchParams])
  const apartment = await cms.getEntry('apartments', slug)

  if (!apartment || apartment.data.status !== 'published') notFound()

  const { data } = apartment
  const checkIn = isDate(search.checkIn) ? search.checkIn : dateValue(14)
  const requestedCheckOut = isDate(search.checkOut) ? search.checkOut : dateValue(17)
  const fallbackOut = (() => {
    const d = new Date(`${checkIn}T00:00:00Z`)
    d.setUTCDate(d.getUTCDate() + 1)
    return d.toISOString().slice(0, 10)
  })()
  const checkOut = requestedCheckOut > checkIn ? requestedCheckOut : fallbackOut

  const requestedGuests = Number(search.guests)
  const guests =
    Number.isInteger(requestedGuests) && requestedGuests >= 1 && requestedGuests <= data.guests
      ? requestedGuests
      : Math.min(2, data.guests)

  const initialPlan: CheckoutPaymentPlan =
    search.plan === 'deposit_30' ? 'deposit_30' : 'full'

  const catalogItem = getCatalogItemBySlug(apartment.slug)
  const [availabilityMap, roomPhotosBundle, roomOverride] = await Promise.all([
    getAvailabilityForDates(checkIn, checkOut, apartment.slug),
    catalogItem ? getRoomPhotosForType(catalogItem.roomTypeId) : Promise.resolve(null),
    getPublicRoomTypeOverrideBySlug(apartment.slug),
  ])
  const roomAvailability = availabilityMap[apartment.slug]
  const roomName = roomOverride?.name ?? data.name
  const roomDetail = roomOverride?.shortDescription?.trim() || data.detail
  const roomBeds = roomOverride?.bedsSummary ?? data.beds
  const maxGuests = roomOverride?.capacity ?? data.guests
  const roomSize = roomOverride ? `${roomOverride.areaSqm} m²` : data.size
  const effectiveNightPrice =
    roomAvailability?.averageNightPrice ?? roomOverride?.pricePerNight ?? data.price
  const roomCoverImage = roomPhotosBundle?.cover?.src ?? data.image
  const roomCoverAlt = roomPhotosBundle?.cover?.alt || data.imageAlt

  const backHref = `/apartament/${apartment.slug}?checkIn=${encodeURIComponent(checkIn)}&checkOut=${encodeURIComponent(checkOut)}&guests=${guests}`

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="apartment-header">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <Link
            className="brand flex items-center gap-3"
            href="/"
            aria-label="Jaśmin Rowy — strona główna"
          >
            <span className="brand-mark">
              <Waves aria-hidden="true" className="size-5" />
            </span>
            <span className="flex flex-col leading-tight">
              <span className="brand-name">JAŚMIN</span>
              <span className="brand-place">ROWY · APARTAMENTY</span>
            </span>
          </Link>

          <div className="flex items-center gap-4">
            <span className="hidden items-center gap-1.5 text-xs font-medium text-emerald-900 sm:inline-flex">
              <ShieldCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              Bezpieczna rezerwacja online
            </span>
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-700 transition hover:border-stone-400 hover:text-stone-950"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Wróć do oferty
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 pb-16 pt-6 sm:px-8 sm:pt-8">
        <BookingPageFlow
          slug={apartment.slug}
          roomName={roomName}
          roomDetail={roomDetail}
          roomImage={roomCoverImage}
          roomImageAlt={roomCoverAlt}
          beds={roomBeds}
          size={roomSize}
          pricePerNight={effectiveNightPrice}
          checkIn={checkIn}
          checkOut={checkOut}
          guestsCount={guests}
          initialPlan={initialPlan}
          backHref={backHref}
        />
      </div>
    </main>
  )
}
