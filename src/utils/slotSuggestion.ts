import type { Reservation, Unit } from '../types/schedule';
import { availableCountOnDate, canBookType } from './availability';
import { addDays, diffDays } from './dateUtils';

export interface StayRange {
  checkIn: string;
  checkOut: string;
  nights: number;
}

/**
 * Sprawdza, czy dzień `dateIso` jest dostępny na zameldowanie w konkretnej jednostce.
 */
export function isDateAvailableForCheckIn(
  dateIso: string,
  unitReservations: Reservation[],
): boolean {
  return !unitReservations.some(
    (res) => res.checkIn <= dateIso && dateIso < res.checkOut,
  );
}

function findNextCheckIn(
  afterIso: string,
  unitReservations: Reservation[],
): string | null {
  let nearest: string | null = null;
  for (const res of unitReservations) {
    if (res.checkIn > afterIso) {
      if (nearest === null || res.checkIn < nearest) {
        nearest = res.checkIn;
      }
    }
  }
  return nearest;
}

function findPreviousCheckOut(
  beforeIso: string,
  unitReservations: Reservation[],
): string | null {
  let nearest: string | null = null;
  for (const res of unitReservations) {
    if (res.checkOut <= beforeIso) {
      if (nearest === null || res.checkOut > nearest) {
        nearest = res.checkOut;
      }
    }
  }
  return nearest;
}

/**
 * Sugeruje zakres pobytu od `startIso` dla klikniętej jednostki,
 * skracając pobyt jeśli wcześniej zaczyna się kolejna rezerwacja na tej jednostce.
 */
export function suggestStayRange(
  startIso: string,
  unitReservations: Reservation[],
  defaultNights = 3,
): StayRange | null {
  if (!isDateAvailableForCheckIn(startIso, unitReservations)) {
    return null;
  }

  const desiredOut = addDays(startIso, defaultNights);
  const nextCheckIn = findNextCheckIn(startIso, unitReservations);
  const checkOut =
    nextCheckIn && nextCheckIn < desiredOut ? nextCheckIn : desiredOut;
  const nights = diffDays(startIso, checkOut);

  if (nights < 1) return null;

  return { checkIn: startIso, checkOut, nights };
}

/**
 * Sugeruje zakres pobytu od `startIso` na poziomie typu pokoju (kiedy wiersz typu jest zwinięty).
 */
export function suggestTypeStayRange(
  startIso: string,
  typeId: string,
  reservations: Reservation[],
  units: Unit[],
  defaultNights = 3,
): StayRange | null {
  if (availableCountOnDate(typeId, startIso, reservations, units) < 1) {
    return null;
  }

  let nights = 0;
  for (let i = 0; i < defaultNights; i += 1) {
    const nightIso = addDays(startIso, i);
    if (availableCountOnDate(typeId, nightIso, reservations, units) >= 1) {
      nights += 1;
    } else {
      break;
    }
  }
  if (nights < 1) return null;

  const checkOut = addDays(startIso, nights);
  if (!canBookType(typeId, startIso, checkOut, reservations, units)) return null;
  return { checkIn: startIso, checkOut, nights };
}

/**
 * Wylicza zakres podczas przeciągania myszką od `anchorIso` do `currentIso`
 * w układzie pełnodniowym na wierszu konkretnej jednostki.
 */
export function resolveDragRange(
  anchorIso: string,
  currentIso: string,
  unitReservations: Reservation[],
  defaultNights = 3,
): StayRange | null {
  if (currentIso === anchorIso) {
    return suggestStayRange(anchorIso, unitReservations, defaultNights);
  }

  if (currentIso > anchorIso) {
    if (!isDateAvailableForCheckIn(anchorIso, unitReservations)) {
      return null;
    }
    const desiredOut = addDays(currentIso, 1);
    const nextCheckIn = findNextCheckIn(anchorIso, unitReservations);
    const checkOut =
      nextCheckIn && nextCheckIn < desiredOut ? nextCheckIn : desiredOut;
    const nights = diffDays(anchorIso, checkOut);
    if (nights < 1) return null;
    return { checkIn: anchorIso, checkOut, nights };
  }

  if (!isDateAvailableForCheckIn(anchorIso, unitReservations)) {
    return null;
  }
  const desiredOut = addDays(anchorIso, 1);
  const prevCheckOut = findPreviousCheckOut(anchorIso, unitReservations);
  const checkIn =
    prevCheckOut && prevCheckOut > currentIso ? prevCheckOut : currentIso;
  const nights = diffDays(checkIn, desiredOut);
  if (nights < 1) return null;

  return { checkIn, checkOut: desiredOut, nights };
}
