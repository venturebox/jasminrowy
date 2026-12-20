export interface BookingCatalogItem {
  slug: string
  roomTypeId: string
  name: string
  totalUnits: number
  pricePerNight: number
  maxGuests: number
}

export const BOOKING_CATALOG: Record<string, BookingCatalogItem> = {
  'pokoj-dwuosobowy': {
    slug: 'pokoj-dwuosobowy',
    roomTypeId: 'type-double',
    name: 'Pokój dwuosobowy',
    totalUnits: 6,
    pricePerNight: 290,
    maxGuests: 3,
  },
  'pokoj-trzyosobowy-basic': {
    slug: 'pokoj-trzyosobowy-basic',
    roomTypeId: 'type-triple-basic',
    name: 'Pokój Trzyosobowy',
    totalUnits: 6,
    pricePerNight: 370,
    maxGuests: 3,
  },
  'apartament-rodzinny-1-sypialnia': {
    slug: 'apartament-rodzinny-1-sypialnia',
    roomTypeId: 'type-family-1br',
    name: 'Apartamenty',
    totalUnits: 4,
    pricePerNight: 620,
    maxGuests: 6,
  },
}

export function getCatalogItemBySlug(slug: string): BookingCatalogItem | null {
  return BOOKING_CATALOG[slug] ?? null
}
