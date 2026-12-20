import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Content } from 'v0-cms/react'
import { ArrowLeft, ArrowRight, BedDouble, Check, MapPin, Ruler, Users, Waves } from 'lucide-react'
import ApartmentGallery from '@/components/apartment-gallery'
import BookingCheckout from '@/components/booking-checkout'
import { getAvailabilityForDates } from '@/lib/availability-server'
import { getCatalogItemBySlug } from '@/lib/booking-catalog'
import { cms } from '@/lib/cms'
import { getRoomPhotosForType } from '@/lib/room-photos-server'
import { getPublicRoomTypeOverrideBySlug } from '@/lib/room-types-server'

export const dynamic = 'force-dynamic'

function dateValue(daysFromNow: number) {
  const date = new Date()
  date.setDate(date.getDate() + daysFromNow)
  return date.toISOString().slice(0, 10)
}

function isDate(value: string | undefined): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const [apartment, roomOverride] = await Promise.all([
    cms.getEntry('apartments', slug),
    getPublicRoomTypeOverrideBySlug(slug),
  ])

  if (!apartment || apartment.data.status !== 'published') {
    return { title: 'Apartamenty Jaśmin Rowy' }
  }

  const titleName = roomOverride?.name ?? apartment.data.name
  const detailText = roomOverride?.shortDescription?.trim() || apartment.data.detail

  return {
    title: `${titleName} | Apartamenty Jaśmin Rowy`,
    description: `${detailText}. Sprawdź szczegóły i zapytaj o dostępność w Pensjonacie Jaśmin w Rowach.`,
  }
}

export default async function ApartmentPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ checkIn?: string; checkOut?: string; guests?: string }>
}) {
  const [{ slug }, search] = await Promise.all([params, searchParams])
  const [apartment, roomOverride] = await Promise.all([
    cms.getEntry('apartments', slug),
    getPublicRoomTypeOverrideBySlug(slug),
  ])

  const publishedCms = apartment && apartment.data.status === 'published' ? apartment : null
  if (!roomOverride && !publishedCms) notFound()

  const data = publishedCms?.data
  const effectiveSlug = roomOverride?.slug ?? publishedCms?.slug ?? slug
  const checkIn = isDate(search.checkIn) ? search.checkIn : dateValue(14)
  const requestedCheckOut = isDate(search.checkOut) ? search.checkOut : dateValue(17)
  const checkOut = requestedCheckOut > checkIn ? requestedCheckOut : dateValue(17)
  const catalogItem = getCatalogItemBySlug(effectiveSlug)
  const targetRoomTypeId = roomOverride?.id ?? catalogItem?.roomTypeId
  const [availabilityMap, roomPhotosBundle] = await Promise.all([
    getAvailabilityForDates(checkIn, checkOut, effectiveSlug),
    targetRoomTypeId ? getRoomPhotosForType(targetRoomTypeId) : Promise.resolve(null),
  ])
  const initialAvailability = availabilityMap[effectiveSlug]
  const roomName = roomOverride?.name ?? data?.name ?? effectiveSlug
  const roomDetail = roomOverride?.shortDescription?.trim() || data?.detail || roomName
  const roomBeds = roomOverride?.bedsSummary ?? data?.beds ?? 'Do ustalenia'
  const maxGuests = roomOverride?.capacity ?? data?.guests ?? 2
  const basePrice = roomOverride?.pricePerNight ?? data?.price ?? 290
  const roomSize = roomOverride ? `${roomOverride.areaSqm} m²` : (data?.size ?? '—')
  const roomFeatures =
    roomOverride && roomOverride.amenities.length > 0
      ? roomOverride.amenities
      : (data?.features ?? [])
  const roomDescription = roomOverride?.description?.trim() || ''
  const requestedGuests = Number(search.guests)
  const guests = Number.isInteger(requestedGuests) && requestedGuests >= 1 && requestedGuests <= maxGuests ? requestedGuests : Math.min(2, maxGuests)
  const subject = encodeURIComponent(`Zapytanie o pobyt — ${roomName}`)
  const message = encodeURIComponent(`Dzień dobry, proszę o sprawdzenie dostępności apartamentu ${roomName} w terminie ${checkIn} – ${checkOut}, dla ${guests} ${guests === 1 ? 'osoby' : 'osób'}.`)
  const requestHref = `mailto:rezerwacje@jasminrowy.pl?subject=${subject}&body=${message}`
  const photos =
    roomPhotosBundle && roomPhotosBundle.photos.length > 0
      ? roomPhotosBundle.photos.map((p, index) => ({
          src: p.src,
          alt: p.alt || `${roomName} — zdjęcie ${index + 1}`,
        }))
      : data?.gallery && data.gallery.length > 0
        ? data.gallery.map((src, index) => ({
            src,
            alt: `${roomName} — zdjęcie ${index + 1}`,
          }))
        : [
            { src: data?.image ?? '/rowy-coast.png', alt: data?.imageAlt ?? roomName },
            { src: '/gallery-bedroom.png', alt: 'Sypialnia w pensjonacie Jaśmin' },
            { src: '/gallery-kitchen.png', alt: 'Kuchnia i jadalnia w pensjonacie Jaśmin' },
          ]

  return (
    <main className="apartment-page min-h-screen bg-background text-foreground">
      <header className="apartment-header">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <Link className="brand flex items-center gap-3" href="/" aria-label="Jaśmin Rowy — strona główna">
            <span className="brand-mark"><Waves aria-hidden="true" className="size-5" /></span>
            <span className="flex flex-col leading-tight"><span className="brand-name">JAŚMIN</span><span className="brand-place">ROWY · APARTAMENTY</span></span>
          </Link>
          <a className="header-cta inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold" href={requestHref}>Zapytaj o termin <ArrowRight aria-hidden="true" className="size-4" /></a>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 pb-16 pt-7 sm:px-8 sm:pb-20 sm:pt-10">
        <Link className="apartment-back" href="/#oferty"><ArrowLeft aria-hidden="true" /> Wszystkie apartamenty</Link>
        <div className="apartment-title-row">
          <div>
            <p className="eyebrow">PENSJONAT JAŚMIN · ROWY</p>
            <h1>{roomName}</h1>
            <p className="apartment-location"><MapPin aria-hidden="true" /> {roomDetail}</p>
          </div>
        </div>

        <ApartmentGallery roomName={roomName} photos={photos} />

        <div className="apartment-layout">
          <article className="apartment-copy">
            <div className="apartment-facts" aria-label="Najważniejsze informacje">
              <span><Users aria-hidden="true" /> Do {maxGuests} osób</span>
              <span><BedDouble aria-hidden="true" /> {roomBeds}</span>
              <span><Ruler aria-hidden="true" /> {roomSize}</span>
            </div>
            <section className="apartment-description">
              <p className="eyebrow">POZNAJ APARTAMENT</p>
              <h2>Wypoczynek po swojemu</h2>
              {roomDescription ? (
                <p>{roomDescription}</p>
              ) : publishedCms ? (
                <Content markdown={publishedCms.body} />
              ) : (
                <p>{roomDetail}</p>
              )}
            </section>
            <section className="apartment-features">
              <p className="eyebrow">UDOGODNIENIA</p>
              <h2>Na miejscu czeka</h2>
              <ul>
                {roomFeatures.map((feature) => <li key={feature}><Check aria-hidden="true" /> {feature}</li>)}
              </ul>
            </section>
            <p className="apartment-price-note">Cena orientacyjna za noc. Ostateczną cenę i dostępność potwierdzimy w odpowiedzi na zapytanie.</p>
          </article>

          <aside className="booking-panel" aria-labelledby="booking-panel-title">
            <BookingCheckout
              slug={effectiveSlug}
              roomName={roomName}
              pricePerNight={basePrice}
              maxGuests={maxGuests}
              initialCheckIn={checkIn}
              initialCheckOut={checkOut}
              initialGuests={guests}
              minDate={dateValue(0)}
              initialAvailability={initialAvailability}
            />
          </aside>
        </div>

        <div className="apartment-footer"><Link href="/#oferty"><ArrowLeft aria-hidden="true" /> Wróć do wszystkich apartamentów</Link><div className="flex flex-wrap items-center gap-4"><Link href="/kontakt">Kontakt</Link><Link href="/regulamin">Regulamin</Link><Link href="/polityka-prywatnosci">Polityka prywatności</Link><a href="mailto:rezerwacje@jasminrowy.pl">Masz pytanie? Napisz do nas</a></div></div>
      </div>
    </main>
  )
}
