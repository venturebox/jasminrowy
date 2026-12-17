export type RoomCategory = '2-osobowy' | '3-osobowy' | 'Apartament' | 'Domek';

export interface Room {
  id: string;
  name: string;
  category: RoomCategory;
  capacity: number;
  pricePerNight: number;
  floor: string;
}

export type ReservationStatus = 'confirmed' | 'deposit' | 'pending' | 'checked_in';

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
  roomId: string;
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
    barBorder: 'border-emerald-800',
    barText: 'text-white',
    dotColor: 'bg-emerald-700',
    badgeBg: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  },
  confirmed: {
    label: 'Potwierdzona',
    shortLabel: 'Potwierdzona',
    barBg: 'bg-stone-800 hover:bg-stone-900',
    barBorder: 'border-stone-900',
    barText: 'text-white',
    dotColor: 'bg-stone-800',
    badgeBg: 'bg-stone-100 text-stone-900 border-stone-300',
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
