import type { Reservation } from '../types/schedule';
import { rangesOverlap } from './collision';
import { addDays, diffDays, getDaysInMonth, getFirstOfMonthIso } from './dateUtils';

export interface MonthlyOccupancy {
  bookedNights: number;
  daysInMonth: number;
  percent: number;
}

/**
 * Oblicza obłożenie jednego pokoju w zadanym miesiącu kalendarzowym (0-based monthIndex).
 * Rezerwacje przechodzące przez przełom miesięcy są przycinane do granic tego miesiąca.
 */
export function calculateRoomMonthlyOccupancy(
  roomReservations: Reservation[],
  year: number,
  monthIndex: number,
): MonthlyOccupancy {
  const daysInMonth = getDaysInMonth(year, monthIndex);
  const monthStart = getFirstOfMonthIso(year, monthIndex);
  const monthEndExclusive = addDays(monthStart, daysInMonth);

  let bookedNights = 0;

  for (const res of roomReservations) {
    if (!rangesOverlap(res.checkIn, res.checkOut, monthStart, monthEndExclusive)) {
      continue;
    }
    const clampedStart = res.checkIn < monthStart ? monthStart : res.checkIn;
    const clampedEnd =
      res.checkOut > monthEndExclusive ? monthEndExclusive : res.checkOut;
    bookedNights += Math.max(0, diffDays(clampedStart, clampedEnd));
  }

  const percent =
    daysInMonth > 0
      ? Math.min(100, Math.round((bookedNights / daysInMonth) * 100))
      : 0;

  return {
    bookedNights: Math.min(daysInMonth, bookedNights),
    daysInMonth,
    percent,
  };
}
