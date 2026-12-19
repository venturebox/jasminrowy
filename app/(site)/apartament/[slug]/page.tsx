import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Content } from 'v0-cms/react'
import { ArrowLeft, ArrowRight, BedDouble, CalendarDays, Check, MapPin, Ruler, Star, Users, Waves } from 'lucide-react'
import { cms } from '@/lib/cms'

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
  const apartment = await cms.getEntry('apartments', slug)

  if (!apartment || apartment.data.status !== 'published') {
    return { title: 'Apartamenty Jaśmin Rowy' }
  }

  return {
    title: `${apartment.data.name} | Apartamenty Jaśmin Rowy`,
    description: `${apartment.data.detail}. Sprawdź szczegóły i zapytaj o dostępność w Pensjonacie Jaśmin w Rowach.`,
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
  const apartment = await cms.getEntry('apartments', slug)

  if (!apartment || apartment.data.status !== 'published') notFound()

  const { data } = apartment
  const checkIn = isDate(search.checkIn) ? search.checkIn : dateValue(14)
  const requestedCheckOut = isDate(search.checkOut) ? search.checkOut : dateValue(17)
  const checkOut = requestedCheckOut > checkIn ? requestedCheckOut : dateValue(17)
  const requestedGuests = Number(search.guests)
  const guests = Number.isInteger(requestedGuests) && requestedGuests >= 1 && requestedGuests <= data.guests ? requestedGuests : Math.min(2, data.guests)
  const subject = encodeURIComponent(`Zapytanie o pobyt — ${data.name}`)
  const message = encodeURIComponent(`Dzień dobry, proszę o sprawdzenie dostępności apartamentu ${data.name} w terminie ${checkIn} – ${checkOut}, dla ${guests} ${guests === 1 ? 'osoby' : 'osób'}.`)
  const requestHref = `mailto:rezerwacje@jasminrowy.pl?subject=${subject}&body=${message}`
  const photos = [
    { src: data.image, alt: data.imageAlt },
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
            <h1>{data.name}</h1>
            <p className="apartment-location"><MapPin aria-hidden="true" /> {data.detail}</p>
          </div>
          <span className="apartment-rating"><Star aria-hidden="true" /> {data.rating} <span>({data.reviews} opinii)</span></span>
        </div>

        <section className="apartment-gallery" aria-label={`Zdjęcia: ${data.name}`}>
          {photos.map((photo, index) => (
            <div className={`apartment-photo apartment-photo-${index + 1}`} key={photo.src}>
              <Image src={photo.src} alt={photo.alt} fill priority={index === 0} sizes={index === 0 ? '(max-width: 700px) 100vw, 66vw' : '(max-width: 700px) 100vw, 33vw'} />
            </div>
          ))}
        </section>

        <div className="apartment-layout">
          <article className="apartment-copy">
            <div className="apartment-facts" aria-label="Najważniejsze informacje">
              <span><Users aria-hidden="true" /> Do {data.guests} osób</span>
              <span><BedDouble aria-hidden="true" /> {data.beds}</span>
              <span><Ruler aria-hidden="true" /> {data.size}</span>
            </div>
            <section className="apartment-description">
              <p className="eyebrow">POZNAJ APARTAMENT</p>
              <h2>Wypoczynek po swojemu</h2>
              <Content markdown={apartment.body} />
            </section>
            <section className="apartment-features">
              <p className="eyebrow">UDOGODNIENIA</p>
              <h2>Na miejscu czeka</h2>
              <ul>
                {data.features.map((feature) => <li key={feature}><Check aria-hidden="true" /> {feature}</li>)}
              </ul>
            </section>
            <p className="apartment-price-note">Cena orientacyjna za noc. Ostateczną cenę i dostępność potwierdzimy w odpowiedzi na zapytanie.</p>
          </article>

          <aside className="booking-panel" aria-labelledby="booking-panel-title">
            <div className="booking-panel-heading">
              <div><p className="eyebrow">BEZPOŚREDNIO U GOSPODARZA</p><h2 id="booking-panel-title">Sprawdź termin</h2></div>
              <span className="booking-price"><strong>{data.price} zł</strong><small>/ noc</small></span>
            </div>
            <form className="booking-dates" method="get" action={`/apartament/${apartment.slug}`}>
              <label>Przyjazd<input aria-label="Data przyjazdu" name="checkIn" type="date" min={dateValue(0)} defaultValue={checkIn} required /></label>
              <label>Wyjazd<input aria-label="Data wyjazdu" name="checkOut" type="date" min={checkIn} defaultValue={checkOut} required /></label>
              <label>Goście<input aria-label="Liczba gości" name="guests" type="number" min="1" max={data.guests} defaultValue={guests} required /></label>
              <button className="booking-update" type="submit"><CalendarDays aria-hidden="true" /> Ustaw termin</button>
            </form>
            <a className="booking-submit" href={requestHref}>Zapytaj o dostępność <ArrowRight aria-hidden="true" /></a>
            <p className="booking-note"><Check aria-hidden="true" /> Bez opłat za rezerwację</p>
          </aside>
        </div>

        <div className="apartment-footer"><Link href="/#oferty"><ArrowLeft aria-hidden="true" /> Wróć do wszystkich apartamentów</Link><a href="mailto:rezerwacje@jasminrowy.pl">Masz pytanie? Napisz do nas</a></div>
      </div>
    </main>
  )
}
