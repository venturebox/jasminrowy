import type { Reservation, RoomBlock } from '../types/schedule';
import { rangesOverlap } from './collision';
import { addDays, diffDays, getDaysInMonth, getFirstOfMonthIso } from './dateUtils';

export interface MonthlyOccupancy {
  bookedNights: number;
  daysInMonth: number;
  totalCapacityNights: number;
  percent: number;
}

/**
 * Zlicza unikalne zablokowane noce (unitId + date) w zadanym miesiącu kalendarzowym,
 * pomijając dni, na które przypada już rezerwacja w tym samym pokoju.
 */
export function countBlockedNightsInMonth(
  blocks: RoomBlock[],
  year: number,
  monthIndex: number,
  reservations: Reservation[] = [],
): number {
  if (blocks.length === 0) return 0;

  const daysInMonth = getDaysInMonth(year, monthIndex);
  const monthStart = getFirstOfMonthIso(year, monthIndex);
  const monthEndExclusive = addDays(monthStart, daysInMonth);

  const seen = new Set<string>();
  for (const block of blocks) {
    if (!block.blockType) continue;
    if (block.date < monthStart || block.date >= monthEndExclusive) continue;
    const hasReservation = reservations.some(
      (res) =>
        res.unitId === block.unitId &&
        res.checkIn <= block.date &&
        block.date < res.checkOut,
    );
    if (hasReservation) continue;
    seen.add(`${block.unitId}::${block.date}`);
  }
  return seen.size;
}

/**
 * Oblicza obłożenie w zadanym miesiącu kalendarzowym (0-based monthIndex).
 * `unitsCount` to liczba aktywnych jednostek (1 dla pojedynczego pokoju, `qty` dla całego typu).
 * Opcjonalna lista `blocks` pomniejsza dostępną pojemność o zablokowane noce.
 */
export function calculateMonthlyOccupancy(
  reservations: Reservation[],
  unitsCount: number,
  year: number,
  monthIndex: number,
  blocks: RoomBlock[] = [],
): MonthlyOccupancy {
  const daysInMonth = getDaysInMonth(year, monthIndex);
  const monthStart = getFirstOfMonthIso(year, monthIndex);
  const monthEndExclusive = addDays(monthStart, daysInMonth);

  let bookedNights = 0;

  for (const res of reservations) {
    if (!rangesOverlap(res.checkIn, res.checkOut, monthStart, monthEndExclusive)) {
      continue;
    }
    const clampedStart = res.checkIn < monthStart ? monthStart : res.checkIn;
    const clampedEnd =
      res.checkOut > monthEndExclusive ? monthEndExclusive : res.checkOut;
    bookedNights += Math.max(0, diffDays(clampedStart, clampedEnd));
  }

  const rawCapacityNights = Math.max(0, unitsCount) * daysInMonth;
  const blockedNights =
    rawCapacityNights > 0
      ? countBlockedNightsInMonth(blocks, year, monthIndex, reservations)
      : 0;
  const totalCapacityNights = Math.max(0, rawCapacityNights - blockedNights);
  const clampedBookedNights = Math.min(totalCapacityNights, bookedNights);
  const percent =
    totalCapacityNights > 0
      ? Math.min(100, Math.round((clampedBookedNights / totalCapacityNights) * 100))
      : 0;

  return {
    bookedNights: clampedBookedNights,
    daysInMonth,
    totalCapacityNights,
    percent,
  };
}
