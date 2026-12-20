export type RoomCategory = '2-osobowy' | '3-osobowy' | 'Apartament' | 'Domek';

export function formatUnitName(label: string, category?: RoomCategory): string {
  if (category === 'Apartament') return `Apartament ${label}`;
  if (category === 'Domek') return `Domek ${label}`;
  return `Pokój ${label}`;
}

export type ReservationSource = 'direct' | 'website' | 'booking_com' | 'beds24' | 'other';

export const RESERVATION_SOURCE_LABELS: Record<ReservationSource, string> = {
  direct: 'Bezpośrednia',
  website: 'Strona WWW',
  booking_com: 'Booking.com',
  beds24: 'Beds24',
  other: 'Inne',
};

export const RESERVATION_SOURCE_SHORT_LABELS: Record<ReservationSource, string> = {
  direct: 'Bezp.',
  website: 'WWW',
  booking_com: 'B.com',
  beds24: 'B24',
  other: 'Inne',
};

export type BedType = 'double' | 'single' | 'sofa' | 'bunk' | 'crib';

export const BED_TYPE_LABELS: Record<BedType, string> = {
  double: 'Łóżko podwójne',
  single: 'Łóżko pojedyncze',
  sofa: 'Rozkładana sofa',
  bunk: 'Łóżko piętrowe',
  crib: 'Łóżeczko dziecięce',
};

export interface RoomBedConfig {
  type: BedType;
  count: number;
}

export type BuiltInRoomAmenity =
  | 'wifi'
  | 'ac'
  | 'balcony'
  | 'kitchenette'
  | 'private_bathroom'
  | 'tv'
  | 'parking'
  | 'pets'
  | 'garden_view'
  | 'coffee'
  | 'hairdryer'
  | 'iron'
  | 'fridge'
  | 'kettle'
  | 'wardrobe'
  | 'table'
  | 'towels'
  | 'toiletries'
  | 'shower'
  | 'non_smoking';

export type RoomAmenity = BuiltInRoomAmenity | (string & {});

export interface CustomAmenity {
  id: string;
  label: string;
}

export const ROOM_AMENITY_LABELS: Record<BuiltInRoomAmenity, string> = {
  wifi: 'Wi-Fi',
  ac: 'Klimatyzacja',
  balcony: 'Balkon / taras',
  kitchenette: 'Aneks kuchenny',
  private_bathroom: 'Prywatna łazienka',
  tv: 'TV z płaskim ekranem',
  parking: 'Bezpłatny parking',
  pets: 'Akceptacja zwierząt',
  garden_view: 'Widok na ogród',
  coffee: 'Ekspres do kawy',
  hairdryer: 'Suszarka do włosów',
  iron: 'Zestaw do prasowania',
  fridge: 'Lodówka',
  kettle: 'Czajnik elektryczny',
  wardrobe: 'Szafa lub garderoba',
  table: 'Stół',
  towels: 'Ręczniki',
  toiletries: 'Bezpłatny zestaw kosmetyków',
  shower: 'Prysznic',
  non_smoking: 'Palenie zabronione',
};

export function getAmenityLabel(
  key: string,
  customAmenities: CustomAmenity[] = [],
): string {
  if (key in ROOM_AMENITY_LABELS) {
    return ROOM_AMENITY_LABELS[key as BuiltInRoomAmenity];
  }
  const found = customAmenities.find((item) => item.id === key);
  return found ? found.label : key;
}

export interface RoomType {
  id: string;
  name: string;
  category: RoomCategory;
  capacity: number;
  pricePerNight: number;
  areaSqm: number;
  shortDescription: string;
  description: string;
  beds: RoomBedConfig[];
  amenities: RoomAmenity[];
  /** Opcjonalne powiązanie z pokojem (typem) w Beds24 */
  beds24RoomId?: number;
}

export type RoomTypeInput = Omit<RoomType, 'id'>;

export interface Unit {
  id: string;
  roomTypeId: string;
  /** Numer lub nazwa fizycznego pokoju, np. "101", "Jaśmin" */
  label: string;
  floor: string;
  /** Czy pokój jest aktywny w sprzedaży (np. wyłączony na czas remontu) */
  active: boolean;
  /** Opcjonalne powiązanie z jednostką (unit) w Beds24 */
  beds24UnitId?: number;
}

export type UnitInput = Omit<Unit, 'id'>;

/** Mapa nadpisanych stawek za noc: dailyRates[roomTypeId][YYYY-MM-DD] = kwota w zł */
export type DailyRatesMap = Record<string, Record<string, number>>;

export type ReservationStatus = 'confirmed' | 'deposit' | 'pending' | 'checked_in';

export type PaymentStatus = 'unpaid' | 'partial' | 'paid';
export type PaymentMethod = 'transfer' | 'card' | 'blik' | 'cash';

export interface InvoiceRecord {
  number: string;
  issuedAt: string;
  buyerName: string;
  buyerNip: string;
  buyerAddress: string;
  vatRate: number;
  netAmount: number;
  vatAmount: number;
  grossAmount: number;
}

export interface ReservationFinance {
  paymentStatus: PaymentStatus;
  paidAmount: number;
  paymentMethod: PaymentMethod | null;
  paidAt: string;
  invoice: InvoiceRecord | null;
}

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  unpaid: 'Nieopłacona',
  partial: 'Częściowo',
  paid: 'Opłacona',
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  transfer: 'Przelew',
  card: 'Karta',
  blik: 'BLIK',
  cash: 'Gotówka',
};

export interface Guest {
  id: string;
  firstName: string;
  lastName: string;
  /** Pełne wyświetlane imię i nazwisko (firstName + lastName) */
  name: string;
  phone: string;
  email: string;
  notes: string;
  createdAt: string;
}

export interface GuestInput {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  notes?: string;
}

export interface Reservation {
  id: string;
  roomTypeId: string;
  /** Przydzielona fizyczna jednostka lub null (do przydzielenia) */
  unitId: string | null;
  /** true = przypięta ręcznie (lub zameldowana); auto-przydział jej nie przenosi */
  unitLocked: boolean;
  source: ReservationSource;
  /** Opcjonalne ID rezerwacji w Beds24 (bookId) */
  externalId?: string;
  /** Opcjonalne powiązanie z kartą klienta w bazie gości */
  guestId?: string;
  guestName: string;
  guestPhone: string;
  guestsCount: number;
  /** ISO date YYYY-MM-DD (zameldowanie od południa) */
  checkIn: string;
  /** ISO date YYYY-MM-DD (wymeldowanie do południa) */
  checkOut: string;
  status: ReservationStatus;
  notes: string;
  finance?: ReservationFinance;
  createdAt: string;
}

export type ReservationInput = Omit<Reservation, 'id' | 'createdAt'>;

export interface StatusMeta {
  label: string;
  shortLabel: string;
  barBg: string;
  barBorder: string;
  barText: string;
  dotColor: string;
  badgeBg: string;
}

export const RESERVATION_STATUS_META: Record<ReservationStatus, StatusMeta> = {
  checked_in: {
    label: 'Zameldowany',
    shortLabel: 'Zameldowany',
    barBg: 'bg-emerald-700 hover:bg-emerald-800',
    barBorder: 'border-emerald-900 border-l-[3px] border-l-amber-500',
    barText: 'text-white',
    dotColor: 'bg-emerald-700',
    badgeBg: 'bg-emerald-700 text-emerald-50 border-emerald-800',
  },
  confirmed: {
    label: 'Potwierdzona',
    shortLabel: 'Potwierdzona',
    barBg: 'bg-emerald-600 hover:bg-emerald-700',
    barBorder: 'border-emerald-700',
    barText: 'text-white',
    dotColor: 'bg-emerald-600',
    badgeBg: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  },
  deposit: {
    label: 'Zaliczka',
    shortLabel: 'Zaliczka',
    barBg: 'bg-amber-50 hover:bg-amber-100/90',
    barBorder: 'border-amber-300 border-l-[3px] border-l-amber-600',
    barText: 'text-amber-950',
    dotColor: 'bg-amber-500',
    badgeBg: 'bg-amber-50 text-amber-950 border-amber-300',
  },
  pending: {
    label: 'Wstępna',
    shortLabel: 'Wstępna',
    barBg: 'bg-stone-100 hover:bg-stone-200/80',
    barBorder: 'border-stone-400 border-dashed',
    barText: 'text-stone-800',
    dotColor: 'border border-dashed border-stone-500 bg-stone-100',
    badgeBg: 'bg-stone-100 text-stone-800 border-stone-300',
  },
};

export type RoomBlockType = 'checkin_closed' | 'closed';

export interface RoomBlock {
  id: string;
  unitId: string;
  roomTypeId: string;
  date: string; // YYYY-MM-DD
  blockType: RoomBlockType | null;
  allowedSource?: ReservationSource | null;
  reason?: string;
}

export interface RoomPhoto {
  id: string;
  roomTypeId: string;
  url: string;
  storagePath: string | null;
  alt: string;
  isCover: boolean;
  sortOrder: number;
  createdAt: string;
}
