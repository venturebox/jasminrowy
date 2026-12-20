'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { RoomAvailabilityResult } from '@/lib/availability-server'
import type { PublicGalleryPhoto } from '@/lib/gallery'
import {
  AlertCircle,
  ArrowRight,
  Camera,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Footprints,
  Heart,
  Loader2,
  MapPin,
  Menu,
  Minus,
  Plus,
  SlidersHorizontal,
  Users,
  Waves,
  Wifi,
  X,
} from 'lucide-react'

const defaultGalleryPhotos: PublicGalleryPhoto[] = [
  { id: 'default-0', src: '/rowy-coast.png', title: 'Widok na plażę i Bałtyk', alt: 'Apartament Jaśmin z widokiem na plażę i Bałtyk' },
  { id: 'default-1', src: '/gallery-bedroom.png', title: 'Sypialnia', alt: 'Jasna sypialnia z naturalnymi, nadmorskimi dodatkami' },
  { id: 'default-2', src: '/gallery-kitchen.png', title: 'Kuchnia i jadalnia', alt: 'Kuchnia i jadalnia w apartamencie Jaśmin' },
  { id: 'default-3', src: '/apartment-sosnowy.png', title: 'Taras wśród zieleni', alt: 'Taras apartamentu wśród nadmorskiej zieleni' },
  { id: 'default-4', src: '/gallery-beach.png', title: 'Plaża w Rowach', alt: 'Piaszczysta plaża i nadmorskie wydmy w okolicy Rowów' },
  { id: 'default-5', src: '/gallery-gardno.png', title: 'Jezioro Gardno', alt: 'Spokojne jezioro Gardno otoczone trzcinami i lasem' },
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

function formatPlDateShort(iso: string) {
  const [y, m, d] = iso.split('-')
  if (!y || !m || !d) return iso
  return `${d}.${m}.${y}`
}

function formatGuestsPl(count: number) {
  if (count === 1) return '1 osoba'
  if (count >= 2 && count <= 4) return `${count} osoby`
  return `${count} osób`
}

export default function BookingLanding({
  stays,
  galleryPhotos: initialGalleryPhotos,
  initialCheckIn,
  initialCheckOut,
  initialAvailability,
}: {
  stays: Stay[]
  galleryPhotos?: PublicGalleryPhoto[]
  initialCheckIn?: string
  initialCheckOut?: string
  initialAvailability?: Record<string, RoomAvailabilityResult>
}) {
  const galleryPhotos =
    initialGalleryPhotos && initialGalleryPhotos.length > 0
      ? initialGalleryPhotos
      : defaultGalleryPhotos
  const [guests, setGuests] = useState<number | null>(null)
  const [checkIn, setCheckIn] = useState(initialCheckIn ?? '')
  const [checkOut, setCheckOut] = useState(initialCheckOut ?? '')
  const [searchedGuests, setSearchedGuests] = useState<number | null>(null)
  const hasDates = Boolean(checkIn && checkOut && checkOut > checkIn)
  const [availabilityMap, setAvailabilityMap] = useState<
    Record<string, RoomAvailabilityResult>
  >(initialAvailability ?? {})
  const [checkingAvailability, setCheckingAvailability] = useState(false)
  const [availabilityError, setAvailabilityError] = useState<string | null>(null)
  const [favorites, setFavorites] = useState<string[]>([])
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [activePhoto, setActivePhoto] = useState(0)
  const safeActivePhoto = activePhoto < galleryPhotos.length ? activePhoto : 0
  const galleryDialog = useRef<HTMLDialogElement>(null)

  const lastFetchedRangeRef = useRef<string | null>(
    initialAvailability && initialCheckIn && initialCheckOut
      ? `${initialCheckIn}:${initialCheckOut}`
      : null,
  )
  const abortControllerRef = useRef<AbortController | null>(null)

  const filteredStays = useMemo(
    () =>
      stays.filter((stay) => {
        if (searchedGuests && stay.guests < searchedGuests) return false
        const avail = availabilityMap[stay.id]
        if (avail && !avail.isBookable) return false
        return true
      }),
    [searchedGuests, stays, availabilityMap],
  )

  const fetchAvailability = async (inDate: string, outDate: string) => {
    if (!inDate || !outDate || outDate <= inDate) return
    abortControllerRef.current?.abort()
    const controller = new AbortController()
    abortControllerRef.current = controller
    lastFetchedRangeRef.current = `${inDate}:${outDate}`

    setCheckingAvailability(true)
    setAvailabilityError(null)
    try {
      const res = await fetch(
        `/api/availability?checkIn=${encodeURIComponent(inDate)}&checkOut=${encodeURIComponent(outDate)}`,
        { signal: controller.signal },
      )
      if (!res.ok) {
        setAvailabilityError('Nie udało się sprawdzić aktualnej dostępności.')
        return
      }
      const data = (await res.json()) as {
        availability?: Record<string, RoomAvailabilityResult>
      }
      if (data.availability) {
        setAvailabilityMap(data.availability)
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setAvailabilityError('Błąd połączenia podczas sprawdzania dostępności.')
    } finally {
      if (abortControllerRef.current === controller) {
        setCheckingAvailability(false)
      }
    }
  }

  useEffect(() => {
    if (!checkIn || !checkOut || checkOut <= checkIn) {
      lastFetchedRangeRef.current = null
      setAvailabilityMap({})
      setAvailabilityError(null)
      return
    }
    const key = `${checkIn}:${checkOut}`
    if (lastFetchedRangeRef.current === key) return
    const timer = setTimeout(() => {
      void fetchAvailability(checkIn, checkOut)
    }, 220)
    return () => {
      clearTimeout(timer)
      abortControllerRef.current?.abort()
    }
  }, [checkIn, checkOut])

  function searchStays(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSearchedGuests(guests)
    if (hasDates) {
      void fetchAvailability(checkIn, checkOut)
    }
    document.getElementById('oferty')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="announcement flex items-center justify-center gap-2 px-4 py-2 text-center text-xs font-medium tracking-wide sm:text-sm">
        <Waves aria-hidden="true" className="size-4" />
        <span>Rezerwacja bezpośrednia bez prowizji · Rowy</span>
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
            <Link className="nav-link" href="/kontakt">Kontakt</Link>
          </nav>
          <a className="header-cta hidden items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold md:inline-flex" href="#oferty">Znajdź pobyt <ArrowRight aria-hidden="true" className="size-4" /></a>
          <button
            type="button"
            className="mobile-menu md:hidden"
            aria-label={mobileMenuOpen ? 'Zamknij menu' : 'Otwórz menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            {mobileMenuOpen ? <X aria-hidden="true" className="size-5" /> : <Menu aria-hidden="true" className="size-5" />}
          </button>
        </div>
        {mobileMenuOpen && (
          <nav
            aria-label="Nawigacja mobilna"
            className="border-t border-[#e7e3da] bg-[#FCFAF6] px-5 py-3 md:hidden"
          >
            <div className="flex flex-col divide-y divide-[#e7e3da] text-sm font-medium">
              <a className="py-3 text-[#0B281B]" href="#oferty" onClick={() => setMobileMenuOpen(false)}>
                Apartamenty
              </a>
              <a className="py-3 text-[#0B281B]" href="#galeria" onClick={() => setMobileMenuOpen(false)}>
                Galeria
              </a>
              <a className="py-3 text-[#0B281B]" href="#okolica" onClick={() => setMobileMenuOpen(false)}>
                Okolica
              </a>
              <a className="py-3 text-[#0B281B]" href="#dlaczego" onClick={() => setMobileMenuOpen(false)}>
                Dlaczego Jaśmin?
              </a>
              <Link className="py-3 text-[#0B281B]" href="/kontakt" onClick={() => setMobileMenuOpen(false)}>
                Kontakt
              </Link>
            </div>
          </nav>
        )}
      </header>

      <section id="top" className="hero-shell">
        <div className="hero-image-wrap">
          <Image src="/rowy-coast.png" alt="Piaszczysta plaża i spokojny Bałtyk w Rowach" fill priority sizes="100vw" className="hero-image" />
          <div className="hero-shade" />
          <div className="hero-copy mx-auto max-w-7xl px-5 sm:px-8">
            <div className="hero-kicker"><span className="kicker-line" /> PENSJONAT JAŚMIN · ROWY</div>
            <h1 className="text-balance">Odpocznij blisko<br className="hidden sm:block" /> tego, co najważniejsze.</h1>
            <p className="hero-description">Morze na wyciągnięcie ręki. Wygodny apartament. I wreszcie czas tylko dla siebie.</p>
          </div>
        </div>

        <div className="search-wrap mx-auto max-w-7xl px-5 sm:px-8">
          <form className="search-panel" onSubmit={searchStays}>
            <label className="search-field date-field">
              <span className="field-icon"><CalendarDays aria-hidden="true" /></span>
              <span className="field-copy"><span className="field-label">Przyjazd</span><input aria-label="Data przyjazdu" className="date-input" type="date" value={checkIn} min={dateValue(0)} onChange={(event) => { const nextIn = event.target.value; setCheckIn(nextIn); if (nextIn && (!checkOut || checkOut <= nextIn)) { const d = new Date(`${nextIn}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1); setCheckOut(d.toISOString().slice(0, 10)) } }} /></span>
            </label>
            <label className="search-field date-field">
              <span className="field-icon"><CalendarDays aria-hidden="true" /></span>
              <span className="field-copy"><span className="field-label">Wyjazd</span><input aria-label="Data wyjazdu" className="date-input" type="date" value={checkOut} min={checkIn || dateValue(0)} onChange={(event) => setCheckOut(event.target.value)} /></span>
            </label>
            <div className="search-field guest-field">
              <span className="field-icon"><Users aria-hidden="true" /></span>
              <span className="field-copy"><span className="field-label">Goście</span><span className="guest-control"><button type="button" aria-label="Zmniejsz liczbę gości" disabled={guests === null} className="disabled:cursor-not-allowed disabled:opacity-40" onClick={() => setGuests((count) => (count === null || count <= 1 ? null : count - 1))}><Minus aria-hidden="true" /></button><span aria-live="polite" className={guests === null ? 'text-stone-400 font-medium' : ''}>{guests !== null ? formatGuestsPl(guests) : 'Dowolna'}</span><button type="button" aria-label="Zwiększ liczbę gości" disabled={guests === 8} className="disabled:cursor-not-allowed disabled:opacity-40" onClick={() => setGuests((count) => (count === null ? 1 : Math.min(8, count + 1)))}><Plus aria-hidden="true" /></button></span></span>
            </div>
            <button className="search-button" type="submit"><SlidersHorizontal aria-hidden="true" className="size-4 sm:hidden" /><span>Sprawdź pobyty</span><ArrowRight aria-hidden="true" className="size-4" /></button>
          </form>
          <p className="search-note"><Check aria-hidden="true" /> Bez opłat za rezerwację <span>·</span> Bezpośredni kontakt z gospodarzem</p>
        </div>
      </section>

      <section id="oferty" className="offers-section mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-12">
        <div className="section-heading flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="eyebrow">APARTAMENTY I POKOJE</p>
            <h2 className="text-balance">Wybierz swój apartament</h2>
            <p className="section-subtitle tabular-nums">
              {hasDates ? (
                <>
                  Termin: <strong className="font-semibold text-stone-900">{formatPlDateShort(checkIn)} – {formatPlDateShort(checkOut)}</strong>
                  {guests !== null ? ` · ${formatGuestsPl(guests)}` : ''}
                </>
              ) : guests !== null ? (
                <>
                  Liczba gości: <strong className="font-semibold text-stone-900">{formatGuestsPl(guests)}</strong>
                </>
              ) : (
                'Wybierz termin i liczbę gości, aby sprawdzić dostępność oraz cenę pobytu.'
              )}
            </p>
          </div>
          {checkingAvailability && (
            <span className="inline-flex items-center gap-2 text-xs font-medium text-emerald-800">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Sprawdzam dostępność...
            </span>
          )}
        </div>

        {availabilityError && (
          <p className="mt-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900" role="alert">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {availabilityError}
          </p>
        )}

        {(searchedGuests !== null || filteredStays.length === 0) && (
          <p className="results-message" role="status">
            {filteredStays.length
              ? `Oferty${searchedGuests !== null ? ` dla ${searchedGuests} ${searchedGuests === 1 ? 'osoby' : 'osób'}` : ''}${hasDates ? ` w terminie ${formatPlDateShort(checkIn)} – ${formatPlDateShort(checkOut)}` : ''}.`
              : `Brak dostępnych apartamentów${(searchedGuests ?? guests) !== null ? ` dla ${searchedGuests ?? guests} ${(searchedGuests ?? guests) === 1 ? 'osoby' : 'osób'}` : ''}${hasDates ? ` w terminie ${formatPlDateShort(checkIn)} – ${formatPlDateShort(checkOut)}` : ''}. Wybierz inny termin lub skontaktuj się z nami.`}
          </p>
        )}

        <div className="mt-7 flex flex-col gap-4">
          {filteredStays.map((stay) => {
            const isFavorite = favorites.includes(stay.id)
            const avail = availabilityMap[stay.id]
            const isBookable = avail ? avail.isBookable : true
            const nightPrice = avail ? avail.averageNightPrice : stay.price
            const totalPrice = avail ? avail.totalPrice : stay.price
            const nights = avail ? avail.nights : 1

            const badgeStyle =
              !avail || avail.status === 'available' || avail.status === 'limited'
                ? 'border-emerald-200/80 bg-emerald-50/70 text-emerald-900'
                : 'border-rose-200/80 bg-rose-50/80 text-rose-900'

            return (
              <article
                key={stay.id}
                className={`group grid grid-cols-1 overflow-hidden rounded-2xl border bg-white shadow-xs transition hover:shadow-md md:grid-cols-[260px_minmax(0,1fr)_235px] ${
                  isBookable ? 'border-stone-200' : 'border-stone-200/80 opacity-85'
                }`}
              >
                {/* Lewa kolumna: zdjęcie */}
                <div className="relative h-52 w-full overflow-hidden bg-stone-200 md:h-auto md:min-h-[196px]">
                  <Image
                    src={stay.image}
                    alt={stay.imageAlt}
                    fill
                    sizes="(max-width: 768px) 100vw, 260px"
                    className="object-cover transition duration-500 group-hover:scale-[1.03]"
                  />
                  <button
                    className={`favorite-button ${isFavorite ? 'is-favorite' : ''}`}
                    type="button"
                    aria-label={isFavorite ? `Usuń ${stay.name} z zapisanych` : `Zapisz ${stay.name}`}
                    aria-pressed={isFavorite}
                    onClick={() =>
                      setFavorites((current) =>
                        isFavorite
                          ? current.filter((id) => id !== stay.id)
                          : [...current, stay.id],
                      )
                    }
                  >
                    <Heart aria-hidden="true" />
                  </button>
                </div>

                {/* Środkowa kolumna: szczegóły + status dostępności */}
                <div className="flex flex-col justify-between gap-3 p-5">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-serif text-xl font-bold tracking-tight text-stone-900">
                        {stay.name}
                      </h3>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-600">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-emerald-800" aria-hidden="true" />
                        do {stay.guests} osób
                      </span>
                      <span>{stay.beds}</span>
                      <span>{stay.size}</span>
                    </div>

                    <p className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-600">
                      {stay.features.slice(0, 4).map((feature, index) => (
                        <span key={feature} className="inline-flex items-center gap-1.5">
                          {index > 0 && <span aria-hidden="true" className="text-stone-300">·</span>}
                          {index === 0 && (
                            <Wifi className="h-3.5 w-3.5 text-emerald-800" aria-hidden="true" />
                          )}
                          {feature}
                        </span>
                      ))}
                    </p>
                  </div>

                  <div className="pt-1">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${badgeStyle}`}
                    >
                      {isBookable ? (
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {avail ? avail.statusMessage : 'Sprawdź dostępność dla wybranego terminu'}
                    </span>
                  </div>
                </div>

                {/* Prawa kolumna: cena całkowita i CTA */}
                <div className="flex flex-row items-center justify-between gap-4 border-t border-stone-100 bg-stone-50/70 px-5 py-4 md:flex-col md:items-end md:justify-center md:border-t-0 md:border-l md:p-5">
                  <div className="text-left md:text-right">
                    {avail ? (
                      <>
                        <span className="block text-[11px] tabular-nums text-stone-500">
                          {nights} {nights === 1 ? 'noc' : nights < 5 ? 'noce' : 'nocy'} · {nightPrice} zł / noc
                        </span>
                        <strong className="mt-0.5 block text-2xl font-bold tracking-tight tabular-nums text-stone-950">
                          {totalPrice} zł
                        </strong>
                      </>
                    ) : (
                      <>
                        <span className="block text-[11px] tabular-nums text-stone-500">
                          Cena za noc
                        </span>
                        <strong className="mt-0.5 block text-2xl font-bold tracking-tight tabular-nums text-stone-950">
                          {stay.price} zł
                        </strong>
                      </>
                    )}
                  </div>

                  {isBookable ? (
                    <a
                      href={(() => {
                        const params = new URLSearchParams()
                        if (hasDates) {
                          params.set('checkIn', checkIn)
                          params.set('checkOut', checkOut)
                        }
                        if (guests !== null) {
                          params.set('guests', String(guests))
                        }
                        const qs = params.toString()
                        return qs ? `/apartament/${stay.id}?${qs}` : `/apartament/${stay.id}`
                      })()}
                      className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-emerald-950 px-5 text-xs font-semibold text-white transition hover:bg-emerald-800"
                    >
                      Zarezerwuj <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="inline-flex h-11 shrink-0 cursor-not-allowed items-center justify-center rounded-lg border border-stone-300 bg-stone-100 px-4 text-xs font-semibold text-stone-500">
                      Niedostępny
                    </span>
                  )}
                </div>
              </article>
            )
          })}
        </div>
        <p className="price-note">Ceny aktualizowane na podstawie kalendarza stawek i aktualnego obłożenia obiektu.</p>
      </section>

      <section id="galeria" className="gallery-section mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
        <div className="gallery-heading">
          <div><p className="eyebrow">ZOBACZ ZANIM PRZYJEDZIESZ</p><h2 className="text-balance">Twój pobyt od środka</h2><p className="section-subtitle">Zajrzyj do apartamentów i poznaj nadmorską okolicę.</p></div>
          <span className="gallery-count"><Camera aria-hidden="true" /> {galleryPhotos.length} zdjęć</span>
        </div>
        <div className="gallery-grid">
          {galleryPhotos.map((photo, index) => (
            <button className="gallery-tile" key={photo.id} type="button" aria-label={`Powiększ zdjęcie ${index + 1}: ${photo.alt}`} onClick={() => { setActivePhoto(index); galleryDialog.current?.showModal() }}>
              <Image src={photo.src} alt={photo.alt} fill sizes="(max-width: 600px) 50vw, (max-width: 900px) 33vw, 25vw" />
              {index === 0 && <span className="gallery-overlay"><Camera aria-hidden="true" /> Zobacz galerię</span>}
            </button>
          ))}
        </div>
        <dialog ref={galleryDialog} className="gallery-dialog" aria-labelledby="gallery-dialog-heading">
          <div className="gallery-dialog-content">
            <div className="gallery-dialog-top"><h2 id="gallery-dialog-heading">Jaśmin Rowy <span>· {safeActivePhoto + 1} / {galleryPhotos.length}</span></h2><button type="button" aria-label="Zamknij galerię" onClick={() => galleryDialog.current?.close()}><X aria-hidden="true" /></button></div>
            <div className="gallery-dialog-image"><Image src={galleryPhotos[safeActivePhoto].src} alt={galleryPhotos[safeActivePhoto].alt} fill sizes="90vw" /></div>
            <div className="gallery-dialog-controls"><button type="button" onClick={() => setActivePhoto((index) => (index - 1 + galleryPhotos.length) % galleryPhotos.length)}><ChevronLeft aria-hidden="true" /> Poprzednie</button><p>{galleryPhotos[safeActivePhoto].alt}</p><button type="button" onClick={() => setActivePhoto((index) => (index + 1) % galleryPhotos.length)}>Następne <ChevronRight aria-hidden="true" /></button></div>
          </div>
        </dialog>
      </section>

      <section id="okolica" className="attractions-section">
        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
          <div className="attractions-heading"><div><p className="eyebrow">WIĘCEJ NIŻ PLAŻA</p><h2 className="text-balance">Odkryj okolice Rowów</h2></div><p>Przyroda, morze i spokojne ścieżki — zaplanuj swój dzień tak, jak lubisz.</p></div>
          <div className="attractions-grid">
            {attractions.map((attraction) => {
              const AttractionIcon = attraction.icon
              return <article className="attraction-card" key={attraction.title}>
                <div className="attraction-card-top"><span className="attraction-icon"><AttractionIcon aria-hidden="true" /></span><span className="attraction-category">{attraction.category}</span></div>
                <h3>{attraction.title}</h3><p>{attraction.description}</p>
              </article>
            })}
          </div>
        </div>
      </section>

      <section id="dlaczego" className="benefits-section">
        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-12">
          <div className="benefits-heading"><p className="eyebrow">BEZPOŚREDNIO U GOSPODARZY</p><h2>Rezerwuj bez pośredników.</h2></div>
          <div className="benefits-grid">
            <div className="benefit"><span className="benefit-icon"><MapPin aria-hidden="true" /></span><div><h3>Morze naprawdę blisko</h3><p>Spacerem dotrzesz na szeroką, piaszczystą plażę. Bez pakowania auta i szukania parkingu.</p></div></div>
            <div className="benefit"><span className="benefit-icon"><Check aria-hidden="true" /></span><div><h3>Rezerwujesz bezpośrednio</h3><p>Rozmawiasz z gospodarzami. Bez pośredników, ukrytych kosztów i niepotrzebnego stresu.</p></div></div>
            <div className="benefit"><span className="benefit-icon"><Heart aria-hidden="true" /></span><div><h3>Goście wracają do Jaśmina</h3><p>Przyjazne wnętrza, spokojna okolica i lokalne wskazówki od ludzi, którzy znają Rowy.</p></div></div>
          </div>
        </div>
      </section>

      <footer className="site-footer"><div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-7 sm:flex-row sm:items-center sm:justify-between sm:px-8"><a className="footer-brand" href="#top">JAŚMIN <span>ROWY</span></a><p>Masz pytanie? <a href="mailto:rezerwacje@jasminrowy.pl">rezerwacje@jasminrowy.pl</a></p><div className="flex flex-wrap items-center gap-4 text-xs text-stone-600"><Link href="/kontakt" className="hover:text-emerald-900 hover:underline">Kontakt</Link><Link href="/regulamin" className="hover:text-emerald-900 hover:underline">Regulamin</Link><Link href="/polityka-prywatnosci" className="hover:text-emerald-900 hover:underline">Polityka prywatności</Link><span className="copyright">© {new Date().getFullYear()} Pensjonat Jaśmin</span></div></div></footer>
    </main>
  )
}
