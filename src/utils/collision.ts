import type { Reservation, ReservationInput, Room } from '../types/schedule';
import { diffDays, formatDatePl } from './dateUtils';

/**
 * Sprawdza, czy dwa przedziały [aIn, aOut) oraz [bIn, bOut) nakładają się.
 * Wyjazd i przyjazd tego samego dnia (aIn === bOut lub aOut === bIn) NIE jest kolizją.
 */
export function rangesOverlap(
  aCheckIn: string,
  aCheckOut: string,
  bCheckIn: string,
  bCheckOut: string,
): boolean {
  return aCheckIn < bCheckOut && aCheckOut > bCheckIn;
}

/**
 * Zwraca pierwszą rezerwację kolidującą w tym samym pokoju lub null.
 */
export function findConflictingReservation(
  candidate: Pick<ReservationInput, 'roomId' | 'checkIn' | 'checkOut'>,
  existingReservations: Reservation[],
  excludeId?: string,
): Reservation | null {
  for (const existing of existingReservations) {
    if (excludeId && existing.id === excludeId) continue;
    if (existing.roomId !== candidate.roomId) continue;
    if (
      rangesOverlap(
        candidate.checkIn,
        candidate.checkOut,
        existing.checkIn,
        existing.checkOut,
      )
    ) {
      return existing;
    }
  }
  return null;
}

export interface ValidationResult {
  valid: boolean;
  error: string | null;
  warning: string | null;
  conflict: Reservation | null;
}

/**
 * Waliduje dane formularza rezerwacji oraz wykrywa kolizje terminów.
 */
export function validateReservationInput(
  input: ReservationInput,
  room: Room | undefined,
  existingReservations: Reservation[],
  excludeId?: string,
): ValidationResult {
  if (!input.guestName.trim()) {
    return {
      valid: false,
      error: 'Podaj imię i nazwisko gościa.',
      warning: null,
      conflict: null,
    };
  }

  if (!input.roomId || !room) {
    return {
      valid: false,
      error: 'Wybierz pokój dla rezerwacji.',
      warning: null,
      conflict: null,
    };
  }

  if (!input.checkIn || !input.checkOut) {
    return {
      valid: false,
      error: 'Wybierz datę zameldowania i wymeldowania.',
      warning: null,
      conflict: null,
    };
  }

  const nights = diffDays(input.checkIn, input.checkOut);
  if (nights < 1) {
    return {
      valid: false,
      error: 'Data wymeldowania musi być późniejsza niż data zameldowania (min. 1 noc).',
      warning: null,
      conflict: null,
    };
  }

  if (input.guestsCount < 1) {
    return {
      valid: false,
      error: 'Liczba osób musi wynosić co najmniej 1.',
      warning: null,
      conflict: null,
    };
  }

  const conflict = findConflictingReservation(input, existingReservations, excludeId);
  if (conflict) {
    return {
      valid: false,
      error: `Kolizja terminu w pokoju „${room.name}” z rezerwacją gościa ${conflict.guestName} (${formatDatePl(conflict.checkIn)} – ${formatDatePl(conflict.checkOut)}).`,
      warning: null,
      conflict,
    };
  }

  const warning =
    input.guestsCount > room.capacity
      ? `Uwaga: liczba osób (${input.guestsCount}) przekracza standardową pojemność pokoju (${room.capacity} os.).`
      : null;

  return {
    valid: true,
    error: null,
    warning,
    conflict: null,
  };
}
