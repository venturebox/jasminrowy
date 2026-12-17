import type { Reservation } from '../types/schedule';
import { addDays, diffDays } from './dateUtils';

export interface StayRange {
  checkIn: string;
  checkOut: string;
  nights: number;
}

/**
 * Sprawdza, czy dzień `dateIso` jest dostępny na zameldowanie (od południa).
 * Dzień wymeldowania poprzedniego gościa (res.checkOut === dateIso) JEST dostępny.
 */
export function isDateAvailableForCheckIn(
  dateIso: string,
  roomReservations: Reservation[],
): boolean {
  return !roomReservations.some(
    (res) => res.checkIn <= dateIso && dateIso < res.checkOut,
  );
}

/**
 * Zwraca najbliższą datę zameldowania kolejnej rezerwacji po `afterIso` lub null.
 */
function findNextCheckIn(
  afterIso: string,
  roomReservations: Reservation[],
): string | null {
  let nearest: string | null = null;
  for (const res of roomReservations) {
    if (res.checkIn > afterIso) {
      if (nearest === null || res.checkIn < nearest) {
        nearest = res.checkIn;
      }
    }
  }
  return nearest;
}

/**
 * Zwraca najbliższą datę wymeldowania poprzedniej rezerwacji przed (lub równą) `beforeIso` lub null.
 */
function findPreviousCheckOut(
  beforeIso: string,
  roomReservations: Reservation[],
): string | null {
  let nearest: string | null = null;
  for (const res of roomReservations) {
    if (res.checkOut <= beforeIso) {
      if (nearest === null || res.checkOut > nearest) {
        nearest = res.checkOut;
      }
    }
  }
  return nearest;
}

/**
 * Sugeruje zakres pobytu od `startIso`:
 * domyślnie `defaultNights` (3 noce), ale automatycznie skraca się,
 * jeśli wcześniej zaczyna się kolejna rezerwacja w tym samym pokoju.
 */
export function suggestStayRange(
  startIso: string,
  roomReservations: Reservation[],
  defaultNights = 3,
): StayRange | null {
  if (!isDateAvailableForCheckIn(startIso, roomReservations)) {
    return null;
  }

  const desiredOut = addDays(startIso, defaultNights);
  const nextCheckIn = findNextCheckIn(startIso, roomReservations);
  const checkOut =
    nextCheckIn && nextCheckIn < desiredOut ? nextCheckIn : desiredOut;
  const nights = diffDays(startIso, checkOut);

  if (nights < 1) return null;

  return {
    checkIn: startIso,
    checkOut,
    nights,
  };
}

/**
 * Wylicza zakres podczas przeciągania myszką od `anchorIso` do `currentIso`
 * w układzie pełnodniowym (kolumna `currentIso` wchodzi w skład pobytu),
 * zatrzymując krawędź zakresu na granicy sąsiedniej rezerwacji (bez kolizji).
 */
export function resolveDragRange(
  anchorIso: string,
  currentIso: string,
  roomReservations: Reservation[],
  defaultNights = 3,
): StayRange | null {
  if (currentIso === anchorIso) {
    return suggestStayRange(anchorIso, roomReservations, defaultNights);
  }

  if (currentIso > anchorIso) {
    if (!isDateAvailableForCheckIn(anchorIso, roomReservations)) {
      return null;
    }
    const desiredOut = addDays(currentIso, 1);
    const nextCheckIn = findNextCheckIn(anchorIso, roomReservations);
    const checkOut =
      nextCheckIn && nextCheckIn < desiredOut ? nextCheckIn : desiredOut;
    const nights = diffDays(anchorIso, checkOut);
    if (nights < 1) return null;
    return { checkIn: anchorIso, checkOut, nights };
  }

  // Przeciąganie w lewo: zaznaczamy pełne kolumny od currentIso do anchorIso włącznie
  if (!isDateAvailableForCheckIn(anchorIso, roomReservations)) {
    return null;
  }
  const desiredOut = addDays(anchorIso, 1);
  const prevCheckOut = findPreviousCheckOut(anchorIso, roomReservations);
  const checkIn =
    prevCheckOut && prevCheckOut > currentIso ? prevCheckOut : currentIso;
  const nights = diffDays(checkIn, desiredOut);
  if (nights < 1) return null;

  return { checkIn, checkOut: desiredOut, nights };
}
