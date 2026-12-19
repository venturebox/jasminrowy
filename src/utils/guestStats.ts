import type { DailyRatesMap, Guest, Reservation, RoomType } from '../types/schedule';
import { diffDays, todayIso } from './dateUtils';
import { normalizeSearchText } from './guestSearch';
import { calculateStayPrice } from './pricing';

export interface SplitGuestReservations {
  active: Reservation[];
  history: Reservation[];
}

/**
 * Dzieli rezerwacje klienta na:
 * - active: trwające obecnie lub nadchodzące (checkOut >= today), posortowane od najbliższej (checkIn rosnąco)
 * - history: zakończone pobyty (checkOut < today), posortowane od najnowszego (checkIn malejąco)
 */
export function splitGuestReservations(
  guestReservations: Reservation[],
  referenceDateIso: string = todayIso(),
): SplitGuestReservations {
  const active: Reservation[] = [];
  const history: Reservation[] = [];

  for (const res of guestReservations) {
    if (res.checkOut >= referenceDateIso) {
      active.push(res);
    } else {
      history.push(res);
    }
  }

  active.sort((a, b) => a.checkIn.localeCompare(b.checkIn));
  history.sort((a, b) => b.checkIn.localeCompare(a.checkIn));

  return { active, history };
}

export interface GuestProfileStats {
  staysCount: number;
  totalNights: number;
  totalSpent: number;
  lastCheckIn: string | null;
}

/**
 * Zwraca wszystkie rezerwacje przypisane do klienta (po guestId lub znormalizowanej nazwie),
 * posortowane od najnowszej daty zameldowania.
 */
export function getGuestReservations(
  guest: Guest,
  allReservations: Reservation[],
): Reservation[] {
  const normalizedName = normalizeSearchText(guest.name);

  return allReservations
    .filter(
      (res) =>
        res.guestId === guest.id ||
        normalizeSearchText(res.guestName) === normalizedName,
    )
    .sort((a, b) => b.checkIn.localeCompare(a.checkIn));
}

/**
 * Wylicza zagregowane statystyki klienta na podstawie jego rezerwacji i cennika pokoi.
 */
export function calculateGuestProfileStats(
  guestReservations: Reservation[],
  roomTypes: RoomType[],
  dailyRates?: DailyRatesMap,
): GuestProfileStats {
  const typeById = new Map<string, RoomType>();
  for (const roomType of roomTypes) {
    typeById.set(roomType.id, roomType);
  }

  let totalNights = 0;
  let totalSpent = 0;
  let lastCheckIn: string | null = null;

  for (const res of guestReservations) {
    const nights = Math.max(0, diffDays(res.checkIn, res.checkOut));
    const roomType = typeById.get(res.roomTypeId);
    totalNights += nights;
    totalSpent += calculateStayPrice(roomType, res.checkIn, res.checkOut, dailyRates).total;

    if (!lastCheckIn || res.checkIn > lastCheckIn) {
      lastCheckIn = res.checkIn;
    }
  }

  return {
    staysCount: guestReservations.length,
    totalNights,
    totalSpent,
    lastCheckIn,
  };
}
