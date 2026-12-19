import type { Reservation, Unit } from '../types/schedule';
import { canBookType } from './availability';
import { findUnitConflict, isStayStarted } from './collision';
import { addDays, diffDays, todayIso } from './dateUtils';

export type BarDragMode = 'move' | 'resize-start' | 'resize-end';

export interface BarInteractionInput {
  mode: BarDragMode;
  original: Reservation;
  deltaDays: number;
  targetRoomTypeId: string;
  targetUnitId: string | null;
  allReservations: Reservation[];
  units: Unit[];
  referenceDateIso?: string;
}

export interface BarInteractionResult {
  roomTypeId: string;
  unitId: string | null;
  unitLocked: boolean;
  checkIn: string;
  checkOut: string;
  nights: number;
  hasChanged: boolean;
  /** true gdy brak wolnych miejsc w docelowym typie lub kolizja z przypiętą rezerwacją */
  blocked: boolean;
  conflict: Reservation | null;
}

/**
 * Oblicza docelowy typ, jednostkę, daty oraz ewentualną kolizję podczas przenoszenia
 * lub rozciągania lewej/prawej krawędzi kafelka rezerwacji.
 */
export function computeBarInteraction({
  mode,
  original,
  deltaDays,
  targetRoomTypeId,
  targetUnitId,
  allReservations,
  units,
  referenceDateIso = todayIso(),
}: BarInteractionInput): BarInteractionResult {
  const stayStarted = isStayStarted(original, referenceDateIso);
  let roomTypeId = original.roomTypeId;
  let unitId = original.unitId;
  let unitLocked = original.unitLocked;
  let checkIn = original.checkIn;
  let checkOut = original.checkOut;

  if (mode === 'move') {
    roomTypeId = targetRoomTypeId;
    unitId = targetUnitId;
    if (targetUnitId !== original.unitId || targetRoomTypeId !== original.roomTypeId) {
      unitLocked = targetUnitId !== null;
    }
    if (!stayStarted) {
      checkIn = addDays(original.checkIn, deltaDays);
      checkOut = addDays(original.checkOut, deltaDays);
    }
  } else if (mode === 'resize-start' && !stayStarted) {
    const proposedIn = addDays(original.checkIn, deltaDays);
    const maxAllowedIn = addDays(original.checkOut, -1);
    checkIn = proposedIn > maxAllowedIn ? maxAllowedIn : proposedIn;
  } else if (mode === 'resize-end' && !stayStarted) {
    const proposedOut = addDays(original.checkOut, deltaDays);
    const minAllowedOut = addDays(original.checkIn, 1);
    checkOut = proposedOut < minAllowedOut ? minAllowedOut : proposedOut;
  }

  const nights = Math.max(1, diffDays(checkIn, checkOut));
  const hasChanged =
    roomTypeId !== original.roomTypeId ||
    unitId !== original.unitId ||
    checkIn !== original.checkIn ||
    checkOut !== original.checkOut;

  let blocked = false;
  let conflict: Reservation | null = null;

  if (hasChanged) {
    const hasCapacity = canBookType(
      roomTypeId,
      checkIn,
      checkOut,
      allReservations,
      units,
      original.id,
    );
    if (!hasCapacity) {
      blocked = true;
    }

    if (unitId) {
      // Twarda kolizja tylko z przypiętą rezerwacją na tej jednostce (ruchomą może przesunąć reflow)
      const lockedConflict = findUnitConflict(
        unitId,
        checkIn,
        checkOut,
        allReservations,
        original.id,
        true,
      );
      if (lockedConflict) {
        blocked = true;
        conflict = lockedConflict;
      }
    }
  }

  return {
    roomTypeId,
    unitId,
    unitLocked,
    checkIn,
    checkOut,
    nights,
    hasChanged,
    blocked,
    conflict,
  };
}
