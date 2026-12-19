import type { Reservation } from '../types/schedule';
import { rangesOverlap } from './collision';
import { addDays, diffDays, getDaysInMonth, getFirstOfMonthIso } from './dateUtils';

export interface MonthlyOccupancy {
  bookedNights: number;
  daysInMonth: number;
  totalCapacityNights: number;
  percent: number;
}

/**
 * Oblicza obłożenie w zadanym miesiącu kalendarzowym (0-based monthIndex).
 * `unitsCount` to liczba aktywnych jednostek (1 dla pojedynczego pokoju, `qty` dla całego typu).
 */
export function calculateMonthlyOccupancy(
  reservations: Reservation[],
  unitsCount: number,
  year: number,
  monthIndex: number,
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

  const totalCapacityNights = Math.max(0, unitsCount) * daysInMonth;
  const percent =
    totalCapacityNights > 0
      ? Math.min(100, Math.round((bookedNights / totalCapacityNights) * 100))
      : 0;

  return {
    bookedNights: Math.min(totalCapacityNights, bookedNights),
    daysInMonth,
    totalCapacityNights,
    percent,
  };
}
