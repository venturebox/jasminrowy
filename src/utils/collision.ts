import {
  RESERVATION_SOURCE_LABELS,
  type Reservation,
  type ReservationInput,
  type RoomBlock,
  type RoomType,
  type Unit,
} from '../types/schedule';
import { canBookType, findUnitStayBlock } from './availability';
import { diffDays, formatDatePl, todayIso } from './dateUtils';

/**
 * Zwraca true, jeśli pobyt już się rozpoczął (status 'checked_in' lub data przyjazdu <= dziś).
 */
export function isStayStarted(
  reservation: Pick<Reservation, 'checkIn' | 'status'>,
  referenceDateIso: string = todayIso(),
): boolean {
  return reservation.status === 'checked_in' || reservation.checkIn <= referenceDateIso;
}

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
  return aCheckIn < bOutGuard(bCheckOut) && aCheckOut > bCheckIn;
}

function bOutGuard(bCheckOut: string): string {
  return bCheckOut;
}

/**
 * Zwraca pierwszą rezerwację kolidującą na tej samej fizycznej jednostce `unitId` lub null.
 */
export function findUnitConflict(
  unitId: string,
  checkIn: string,
  checkOut: string,
  existingReservations: Reservation[],
  excludeId?: string,
  onlyLocked = false,
): Reservation | null {
  for (const existing of existingReservations) {
    if (excludeId && existing.id === excludeId) continue;
    if (existing.unitId !== unitId) continue;
    if (onlyLocked && !existing.unitLocked) continue;
    if (rangesOverlap(checkIn, checkOut, existing.checkIn, existing.checkOut)) {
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
 * Waliduje dane formularza rezerwacji: sprawdza dostępność typu pokoju (qty),
 * a przy ręcznym przypięciu jednostki — kolizję z inną przypiętą rezerwacją.
 */
export function validateReservationInput(
  input: ReservationInput,
  roomType: RoomType | undefined,
  units: Unit[],
  existingReservations: Reservation[],
  excludeId?: string,
  referenceDateIso: string = todayIso(),
  roomBlocks: RoomBlock[] = [],
): ValidationResult {
  if (excludeId) {
    const previous = existingReservations.find((r) => r.id === excludeId);
    if (
      previous &&
      isStayStarted(previous, referenceDateIso) &&
      (input.checkIn !== previous.checkIn || input.checkOut !== previous.checkOut)
    ) {
      return {
        valid: false,
        error: 'Nie można zmienić terminu pobytu, który już się rozpoczął.',
        warning: null,
        conflict: null,
      };
    }
  }
  if (!input.guestName.trim()) {
    return {
      valid: false,
      error: 'Podaj imię i nazwisko gościa.',
      warning: null,
      conflict: null,
    };
  }

  if (!input.roomTypeId || !roomType) {
    return {
      valid: false,
      error: 'Wybierz typ pokoju dla rezerwacji.',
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

  const activeUnits = units.filter((u) => u.roomTypeId === roomType.id && u.active);
  if (activeUnits.length === 0) {
    return {
      valid: false,
      error: `Typ „${roomType.name}” nie ma aktywnych pokoi w sprzedaży.`,
      warning: null,
      conflict: null,
    };
  }

  if (
    !canBookType(
      roomType.id,
      input.checkIn,
      input.checkOut,
      existingReservations,
      units,
      excludeId,
      roomBlocks,
      input.source,
    )
  ) {
    return {
      valid: false,
      error: `Brak wolnych pokoi typu „${roomType.name}” dla źródła „${RESERVATION_SOURCE_LABELS[input.source]}” w terminie ${formatDatePl(input.checkIn)} – ${formatDatePl(input.checkOut)}.`,
      warning: null,
      conflict: null,
    };
  }

  if (input.unitLocked && input.unitId) {
    const unit = activeUnits.find((u) => u.id === input.unitId);
    if (!unit) {
      return {
        valid: false,
        error: 'Wybrany numer pokoju nie należy do tego typu lub jest wyłączony.',
        warning: null,
        conflict: null,
      };
    }

    const stayBlock =
      roomBlocks.length > 0
        ? findUnitStayBlock(
            input.unitId,
            input.checkIn,
            input.checkOut,
            roomBlocks,
            input.source,
          )
        : null;
    if (stayBlock) {
      const error =
        stayBlock.blockType === 'closed'
          ? `Pokój nr ${unit.label} jest zamknięty w wybranym terminie.`
          : stayBlock.blockType === 'checkin_closed' && stayBlock.date === input.checkIn
            ? `Pokój nr ${unit.label} ma zablokowane zameldowanie w dniu ${formatDatePl(input.checkIn)}.`
            : stayBlock.allowedSource != null
              ? `Pokój nr ${unit.label} w wybranym terminie przyjmuje wyłącznie rezerwacje ze źródła „${RESERVATION_SOURCE_LABELS[stayBlock.allowedSource]}”.`
              : `Pokój nr ${unit.label} jest niedostępny w wybranym terminie.`;
      return {
        valid: false,
        error,
        warning: null,
        conflict: null,
      };
    }

    const lockedConflict = findUnitConflict(
      input.unitId,
      input.checkIn,
      input.checkOut,
      existingReservations,
      excludeId,
      true,
    );
    if (lockedConflict) {
      return {
        valid: false,
        error: `Pokój nr ${unit.label} jest przypięty do rezerwacji gościa ${lockedConflict.guestName} (${formatDatePl(lockedConflict.checkIn)} – ${formatDatePl(lockedConflict.checkOut)}).`,
        warning: null,
        conflict: lockedConflict,
      };
    }
  }

  const warning =
    input.guestsCount > roomType.capacity
      ? `Uwaga: liczba osób (${input.guestsCount}) przekracza standardową pojemność typu (${roomType.capacity} os.).`
      : null;

  return {
    valid: true,
    error: null,
    warning,
    conflict: null,
  };
}
