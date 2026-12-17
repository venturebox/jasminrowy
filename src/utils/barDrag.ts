import type { Reservation } from '../types/schedule';
import { findConflictingReservation } from './collision';
import { addDays, diffDays } from './dateUtils';

export type BarDragMode = 'move' | 'resize-start' | 'resize-end';

export interface BarInteractionInput {
  mode: BarDragMode;
  original: Reservation;
  deltaDays: number;
  targetRoomId: string;
  allReservations: Reservation[];
}

export interface BarInteractionResult {
  roomId: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  hasChanged: boolean;
  conflict: Reservation | null;
}

/**
 * Oblicza docelowy pokój, daty oraz ewentualną kolizję podczas przenoszenia
 * lub rozciągania lewej/prawej krawędzi kafelka rezerwacji.
 */
export function computeBarInteraction({
  mode,
  original,
  deltaDays,
  targetRoomId,
  allReservations,
}: BarInteractionInput): BarInteractionResult {
  let roomId = original.roomId;
  let checkIn = original.checkIn;
  let checkOut = original.checkOut;

  if (mode === 'move') {
    roomId = targetRoomId;
    checkIn = addDays(original.checkIn, deltaDays);
    checkOut = addDays(original.checkOut, deltaDays);
  } else if (mode === 'resize-start') {
    const proposedIn = addDays(original.checkIn, deltaDays);
    const maxAllowedIn = addDays(original.checkOut, -1);
    checkIn = proposedIn > maxAllowedIn ? maxAllowedIn : proposedIn;
  } else if (mode === 'resize-end') {
    const proposedOut = addDays(original.checkOut, deltaDays);
    const minAllowedOut = addDays(original.checkIn, 1);
    checkOut = proposedOut < minAllowedOut ? minAllowedOut : proposedOut;
  }

  const nights = Math.max(1, diffDays(checkIn, checkOut));
  const hasChanged =
    roomId !== original.roomId ||
    checkIn !== original.checkIn ||
    checkOut !== original.checkOut;

  const conflict = hasChanged
    ? findConflictingReservation(
        { roomId, checkIn, checkOut },
        allReservations,
        original.id,
      )
    : null;

  return {
    roomId,
    checkIn,
    checkOut,
    nights,
    hasChanged,
    conflict,
  };
}
