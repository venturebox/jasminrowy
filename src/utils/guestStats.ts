import type { Guest, Reservation, Room } from '../types/schedule';
import { diffDays } from './dateUtils';
import { normalizeSearchText } from './guestSearch';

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
  rooms: Room[],
): GuestProfileStats {
  const roomPriceById = new Map<string, number>();
  for (const room of rooms) {
    roomPriceById.set(room.id, room.pricePerNight);
  }

  let totalNights = 0;
  let totalSpent = 0;
  let lastCheckIn: string | null = null;

  for (const res of guestReservations) {
    const nights = Math.max(0, diffDays(res.checkIn, res.checkOut));
    const pricePerNight = roomPriceById.get(res.roomId) ?? 0;
    totalNights += nights;
    totalSpent += nights * pricePerNight;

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
