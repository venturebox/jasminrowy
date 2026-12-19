'use client'

import Image from 'next/image'
import { useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  Camera,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Footprints,
  Heart,
  MapPin,
  Menu,
  Minus,
  Plus,
  SlidersHorizontal,
  Star,
  Users,
  Waves,
  Wifi,
  X,
} from 'lucide-react'

const galleryPhotos = [
  { src: '/rowy-coast.png', alt: 'Apartament Jaśmin z widokiem na plażę i Bałtyk' },
  { src: '/gallery-bedroom.png', alt: 'Jasna sypialnia z naturalnymi, nadmorskimi dodatkami' },
  { src: '/gallery-kitchen.png', alt: 'Kuchnia i jadalnia w apartamencie Jaśmin' },
  { src: '/apartment-sosnowy.png', alt: 'Taras apartamentu wśród nadmorskiej zieleni' },
  { src: '/gallery-beach.png', alt: 'Piaszczysta plaża i nadmorskie wydmy w okolicy Rowów' },
  { src: '/gallery-gardno.png', alt: 'Spokojne jezioro Gardno otoczone trzcinami i lasem' },
]

const attractions = [
  {
    title: 'Plaża w Rowach',
    category: 'Morze i piasek',
    description: 'Szeroki pas nadmorskiego piasku, morska bryza i długie spacery brzegiem Bałtyku.',
    query: 'Plaża Rowy Polska',
    icon: Waves,
  },
  {
    title: 'Słowiński Park Narodowy',
    category: 'Przyroda',
    description: 'Nadmorskie lasy, jeziora i chronione krajobrazy — Rowy to dobry punkt, by zacząć ich odkrywanie.',
    query: 'Słowiński Park Narodowy Rowy',
    icon: MapPin,
  },
  {
    title: 'Jezioro Gardno',
    category: 'Woda i natura',
    description: 'Rozległa tafla jeziora, trzcinowiska i ciche zakątki do obserwowania przyrody.',
    query: 'Jezioro Gardno',
    icon: Waves,
  },
  {
    title: 'Leśne ścieżki okolicy',
    category: 'Aktywnie',
    description: 'Wybierz się na spokojny spacer lub rowerową przejażdżkę wśród sosnowych borów.',
    query: 'Szlaki piesze rowerowe Rowy Słowiński Park Narodowy',
    icon: Footprints,
  },
]

function dateValue(daysFromNow: number) {
  const date = new Date()
  date.setDate(date.getDate() + daysFromNow)
  return date.toISOString().slice(0, 10)
}

type Stay = {
  id: string
  name: string
  detail: string
  image: string
  imageAlt: string
  guests: number
  beds: string
  size: string
  price: number
  rating: string
  reviews: number
  label: string
  features: string[]
}

export default function BookingLanding({ stays }: { stays: Stay[] }) {
  const [guests, setGuests] = useState(2)
  const [checkIn, setCheckIn] = useState(dateValue(14))
  const [checkOut, setCheckOut] = useState(dateValue(17))
  const [searchedGuests, setSearchedGuests] = useState<number | null>(null)
  const [favorites, setFavorites] = useState<string[]>([])
  const [activePhoto, setActivePhoto] = useState(0)
  const galleryDialog = useRef<HTMLDialogElement>(null)

  const filteredStays = useMemo(
    () => (searchedGuests ? stays.filter((stay) => stay.guests >= searchedGuests) : stays),
    [searchedGuests, stays],
  )

  function searchStays(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSearchedGuests(guests)
    document.getElementById('oferty')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="announcement flex items-center justify-center gap-2 px-4 py-2 text-center text-xs font-medium tracking-wide sm:text-sm">
        <Waves aria-hidden="true" className="size-4" />
        <span>Twój kawałek Bałtyku czeka — odkryj Rowy poza sezonem</span>
        <ArrowRight aria-hidden="true" className="size-3.5" />
      </div>

      <header className="site-header">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <a className="brand flex items-center gap-3" href="#top" aria-label="Jaśmin Rowy — strona główna">
            <span className="brand-mark"><Waves aria-hidden="true" className="size-5" /></span>
            <span className="flex flex-col leading-tight"><span className="brand-name">JAŚMIN</span><span className="brand-place">ROWY · APARTAMENTY</span></span>
          </a>
          <nav className="hidden items-center gap-8 text-sm font-medium md:flex" aria-label="Nawigacja główna">
            <a className="nav-link" href="#oferty">Apartamenty</a>
            <a className="nav-link" href="#galeria">Galeria</a>
            <a className="nav-link" href="#okolica">Atrakcje</a>
            <a className="nav-link" href="#dlaczego">Dlaczego Jaśmin?</a>
          </nav>
          <a className="header-cta hidden items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold md:inline-flex" href="#oferty">Znajdź pobyt <ArrowRight aria-hidden="true" className="size-4" /></a>
          <a href="#oferty" className="mobile-menu md:hidden" aria-label="Przejdź do ofert"><Menu aria-hidden="true" className="size-5" /></a>
        </div>
      </header>

      <section id="top" className="hero-shell">
        <div className="hero-image-wrap">
          <Image src="/rowy-coast.png" alt="Piaszczysta plaża i spokojny Bałtyk w Rowach" fill priority sizes="100vw" className="hero-image" />
          <div className="hero-shade" />
          <div className="hero-copy mx-auto max-w-7xl px-5 sm:px-8">
            <div className="hero-kicker"><span className="kicker-line" /> PENSJONAT JAŚMIN · ROWY</div>
            <h1 className="text-balance">Odpocznij blisko<br className="hidden sm:block" /> tego, co najważniejsze.</h1>
            <p className="hero-description">Morze na wyciągnięcie ręki. Wygodny apartament. I wreszcie czas tylko dla siebie.</p>
            <div className="hero-proof"><span className="proof-stars"><Star /><Star /><Star /><Star /><Star /></span><strong>9,6 / 10</strong><span>na podstawie 105 opinii gości</span></div>
          </div>
        </div>

        <div className="search-wrap mx-auto max-w-7xl px-5 sm:px-8">
          <form className="search-panel" onSubmit={searchStays}>
            <label className="search-field destination-field">
              <span className="field-icon"><MapPin aria-hidden="true" /></span>
              <span className="field-copy"><span className="field-label">Miejsce</span><span className="field-value">Rowy, Polska</span></span>
              <ChevronDown aria-hidden="true" className="field-chevron" />
            </label>
            <label className="search-field date-field">
              <span className="field-icon"><CalendarDays aria-hidden="true" /></span>
              <span className="field-copy"><span className="field-label">Przyjazd</span><input aria-label="Data przyjazdu" className="date-input" type="date" value={checkIn} min={dateValue(0)} onChange={(event) => setCheckIn(event.target.value)} required /></span>
            </label>
            <label className="search-field date-field">
              <span className="field-icon"><CalendarDays aria-hidden="true" /></span>
              <span className="field-copy"><span className="field-label">Wyjazd</span><input aria-label="Data wyjazdu" className="date-input" type="date" value={checkOut} min={checkIn} onChange={(event) => setCheckOut(event.target.value)} required /></span>
            </label>
            <div className="search-field guest-field">
              <span className="field-icon"><Users aria-hidden="true" /></span>
              <span className="field-copy"><span className="field-label">Goście</span><span className="guest-control"><button type="button" aria-label="Zmniejsz liczbę gości" onClick={() => setGuests((count) => Math.max(1, count - 1))}><Minus aria-hidden="true" /></button><span aria-live="polite">{guests} {guests === 1 ? 'osoba' : 'osoby'}</span><button type="button" aria-label="Zwiększ liczbę gości" onClick={() => setGuests((count) => Math.min(8, count + 1))}><Plus aria-hidden="true" /></button></span></span>
            </div>
            <button className="search-button" type="submit"><SlidersHorizontal aria-hidden="true" className="size-4 sm:hidden" /><span>Sprawdź pobyty</span><ArrowRight aria-hidden="true" className="size-4" /></button>
          </form>
          <p className="search-note"><Check aria-hidden="true" /> Bez opłat za rezerwację <span>·</span> Bezpośredni kontakt z gospodarzem</p>
        </div>
      </section>

      <section id="oferty" className="offers-section mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-20">
        <div className="section-heading flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div><p className="eyebrow">DOBRZE TRAFIŁEŚ</p><h2 className="text-balance">Wybierz swój apartament</h2><p className="section-subtitle">Przestrzeń, w której naprawdę odpoczniesz.</p></div>
          <a className="all-offers" href="mailto:rezerwacje@jasminrowy.pl?subject=Zapytanie%20o%20wszystkie%20apartamenty">Zapytaj o wszystkie apartamenty <ArrowRight aria-hidden="true" /></a>
        </div>
        {searchedGuests !== null && <p className="results-message" role="status">{filteredStays.length ? `Apartamenty dla ${searchedGuests} ${searchedGuests === 1 ? 'osoby' : 'osób'} — wybierz swój pobyt.` : `Nie znaleźliśmy apartamentu dla ${searchedGuests} osób. Napisz do nas — sprawdzimy inne możliwości.`}</p>}
        <div className="stays-grid">
          {filteredStays.map((stay) => {
            const isFavorite = favorites.includes(stay.id)
            return <article className="stay-card" key={stay.id}>
              <div className="stay-photo"><Image src={stay.image} alt={stay.imageAlt} fill sizes="(max-width: 700px) 100vw, (max-width: 1050px) 50vw, 33vw" /><span className="stay-badge">{stay.label}</span><button className={`favorite-button ${isFavorite ? 'is-favorite' : ''}`} type="button" aria-label={isFavorite ? `Usuń ${stay.name} z zapisanych` : `Zapisz ${stay.name}`} aria-pressed={isFavorite} onClick={() => setFavorites((current) => isFavorite ? current.filter((id) => id !== stay.id) : [...current, stay.id])}><Heart aria-hidden="true" /></button></div>
              <div className="stay-content">
                <div className="stay-title-row"><div><h3>{stay.name}</h3><p className="stay-detail"><MapPin aria-hidden="true" /> {stay.detail}</p></div><div className="rating"><span>{stay.rating}</span><Star aria-hidden="true" /></div></div>
                <div className="stay-meta"><span><Users aria-hidden="true" /> do {stay.guests} osób</span><span>{stay.beds}</span><span>{stay.size}</span></div>
                <div className="stay-amenities">{stay.features.slice(0, 2).map((feature, index) => <span key={feature}>{index === 0 ? <Wifi aria-hidden="true" /> : <Waves aria-hidden="true" />} {feature}</span>)}</div>
                <div className="stay-footer"><div className="price"><strong>{stay.price} zł</strong><span> / noc</span><small>{stay.reviews} opinii gości</small></div><a className="stay-cta" href={`/apartament/${stay.id}?checkIn=${checkIn}&checkOut=${checkOut}&guests=${guests}`}>Sprawdź termin <ArrowRight aria-hidden="true" /></a></div>
              </div>
            </article>
          })}
        </div>
        <p className="price-note">Ceny orientacyjne za noc. Ostateczną cenę i dostępność potwierdzimy w odpowiedzi na zapytanie.</p>
      </section>

      <section id="galeria" className="gallery-section mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-20">
        <div className="gallery-heading">
          <div><p className="eyebrow">ZOBACZ ZANIM PRZYJEDZIESZ</p><h2 className="text-balance">Twój pobyt od środka</h2><p className="section-subtitle">Zajrzyj do apartamentów i poznaj nadmorską okolicę.</p></div>
          <span className="gallery-count"><Camera aria-hidden="true" /> {galleryPhotos.length} zdjęć</span>
        </div>
        <div className="gallery-grid">
          {galleryPhotos.map((photo, index) => (
            <button className="gallery-tile" key={photo.src} type="button" aria-label={`Powiększ zdjęcie ${index + 1}: ${photo.alt}`} onClick={() => { setActivePhoto(index); galleryDialog.current?.showModal() }}>
              <Image src={photo.src} alt={photo.alt} fill sizes="(max-width: 600px) 50vw, (max-width: 900px) 33vw, 25vw" />
              {index === 0 && <span className="gallery-overlay"><Camera aria-hidden="true" /> Zobacz galerię</span>}
            </button>
          ))}
        </div>
        <dialog ref={galleryDialog} className="gallery-dialog" aria-labelledby="gallery-dialog-heading">
          <div className="gallery-dialog-content">
            <div className="gallery-dialog-top"><h2 id="gallery-dialog-heading">Jaśmin Rowy <span>· {activePhoto + 1} / {galleryPhotos.length}</span></h2><button type="button" aria-label="Zamknij galerię" onClick={() => galleryDialog.current?.close()}><X aria-hidden="true" /></button></div>
            <div className="gallery-dialog-image"><Image src={galleryPhotos[activePhoto].src} alt={galleryPhotos[activePhoto].alt} fill sizes="90vw" /></div>
            <div className="gallery-dialog-controls"><button type="button" onClick={() => setActivePhoto((index) => (index - 1 + galleryPhotos.length) % galleryPhotos.length)}><ChevronLeft aria-hidden="true" /> Poprzednie</button><p>{galleryPhotos[activePhoto].alt}</p><button type="button" onClick={() => setActivePhoto((index) => (index + 1) % galleryPhotos.length)}>Następne <ChevronRight aria-hidden="true" /></button></div>
          </div>
        </dialog>
      </section>

      <section id="okolica" className="attractions-section">
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-20">
          <div className="attractions-heading"><div><p className="eyebrow">WIĘCEJ NIŻ PLAŻA</p><h2 className="text-balance">Odkryj okolice Rowów</h2></div><p>Przyroda, morze i spokojne ścieżki — zaplanuj swój dzień tak, jak lubisz.</p></div>
          <div className="attractions-grid">
            {attractions.map((attraction) => {
              const AttractionIcon = attraction.icon
              return <article className="attraction-card" key={attraction.title}>
                <div className="attraction-card-top"><span className="attraction-icon"><AttractionIcon aria-hidden="true" /></span><span className="attraction-category">{attraction.category}</span></div>
                <h3>{attraction.title}</h3><p>{attraction.description}</p>
                <a href={`https://maps.google.com/?q=${encodeURIComponent(attraction.query)}`} target="_blank" rel="noreferrer">Zobacz na mapie <ArrowRight aria-hidden="true" /></a>
              </article>
            })}
          </div>
        </div>
      </section>

      <section id="dlaczego" className="benefits-section">
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-16">
          <div className="benefits-heading"><p className="eyebrow">MAŁE RZECZY, DUŻA RÓŻNICA</p><h2>Wakacje bez komplikacji.</h2></div>
          <div className="benefits-grid">
            <div className="benefit"><span className="benefit-icon"><MapPin aria-hidden="true" /></span><div><h3>Morze naprawdę blisko</h3><p>Spacerem dotrzesz na szeroką, piaszczystą plażę. Bez pakowania auta i szukania parkingu.</p></div></div>
            <div className="benefit"><span className="benefit-icon"><Check aria-hidden="true" /></span><div><h3>Rezerwujesz bezpośrednio</h3><p>Rozmawiasz z gospodarzami. Bez pośredników, ukrytych kosztów i niepotrzebnego stresu.</p></div></div>
            <div className="benefit"><span className="benefit-icon"><Heart aria-hidden="true" /></span><div><h3>Goście wracają do Jaśmina</h3><p>Przyjazne wnętrza, spokojna okolica i lokalne wskazówki od ludzi, którzy znają Rowy.</p></div></div>
          </div>
        </div>
      </section>

      <section id="lokalizacja" className="location-strip mx-auto flex max-w-7xl flex-col gap-5 px-5 py-12 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="location-copy"><span className="location-icon"><MapPin aria-hidden="true" /></span><div><p className="eyebrow">TU ZACZYNA SIĘ ODPOCZYNEK</p><h2>Rowy, między morzem a Słowińskim Parkiem Narodowym</h2></div></div>
        <a className="location-link" href="https://maps.google.com/?q=Rowy+Polska" target="_blank" rel="noreferrer">Odkryj okolicę <ArrowRight aria-hidden="true" /></a>
      </section>

      <footer className="site-footer"><div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-7 sm:flex-row sm:items-center sm:justify-between sm:px-8"><a className="footer-brand" href="#top">JAŚMIN <span>ROWY</span></a><p>Masz pytanie? <a href="mailto:rezerwacje@jasminrowy.pl">rezerwacje@jasminrowy.pl</a></p><span className="copyright">© {new Date().getFullYear()} Pensjonat Jaśmin</span></div></footer>
    </main>
  )
}
