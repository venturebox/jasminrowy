import type {
  Reservation,
  ReservationSource,
  RoomBlock,
  RoomType,
  Unit,
} from '../types/schedule';
import { addDays, diffDays } from './dateUtils';

/**
 * Sprawdza, czy dana fizyczna jednostka jest zablokowana lub wykluczona przez warunek źródła
 * w dowolnej nocy przedziału [checkIn, checkOut).
 */
export function findUnitStayBlock(
  unitId: string,
  checkIn: string,
  checkOut: string,
  roomBlocks: RoomBlock[],
  source?: ReservationSource,
): RoomBlock | null {
  for (const block of roomBlocks) {
    if (block.unitId !== unitId) continue;
    if (block.date < checkIn || block.date >= checkOut) continue;
    if (block.blockType === 'closed') return block;
    if (block.blockType === 'checkin_closed' && block.date === checkIn) return block;
    if (block.allowedSource != null && source && block.allowedSource !== source) {
      return block;
    }
  }
  return null;
}

function isUnitBlockedOnNight(
  unitId: string,
  nightIso: string,
  checkIn: string,
  roomBlocks: RoomBlock[],
  source?: ReservationSource,
): boolean {
  for (const block of roomBlocks) {
    if (block.unitId !== unitId || block.date !== nightIso) continue;
    if (block.blockType === 'closed') return true;
    if (block.blockType === 'checkin_closed' && nightIso === checkIn) return true;
    if (block.allowedSource != null && source && block.allowedSource !== source) {
      return true;
    }
  }
  return false;
}

/**
 * Zwraca aktywne fizyczne jednostki należące do danego typu pokoju.
 */
export function activeUnitsOfType(typeId: string, units: Unit[]): Unit[] {
  return units.filter((u) => u.roomTypeId === typeId && u.active);
}

/**
 * Zwraca liczbę rezerwacji danego typu obejmujących noc `dateIso`
 * (przedział [checkIn, checkOut) — dzień wymeldowania jest wolny).
 */
export function bookedCountOnDate(
  typeId: string,
  dateIso: string,
  reservations: Reservation[],
  excludeId?: string,
): number {
  let count = 0;
  for (const res of reservations) {
    if (excludeId && res.id === excludeId) continue;
    if (res.roomTypeId !== typeId) continue;
    if (res.checkIn <= dateIso && dateIso < res.checkOut) {
      count += 1;
    }
  }
  return count;
}

/**
 * Zwraca liczbę wolnych jednostek danego typu w nocy `dateIso` (może być ujemna przy overbookingu).
 */
export function availableCountOnDate(
  typeId: string,
  dateIso: string,
  reservations: Reservation[],
  units: Unit[],
  excludeId?: string,
): number {
  const qty = activeUnitsOfType(typeId, units).length;
  return qty - bookedCountOnDate(typeId, dateIso, reservations, excludeId);
}

/**
 * Zwraca minimalną liczbę wolnych jednostek danego typu w całym zakresie [checkIn, checkOut).
 */
export function minAvailableInRange(
  typeId: string,
  checkIn: string,
  checkOut: string,
  reservations: Reservation[],
  units: Unit[],
  excludeId?: string,
  roomBlocks: RoomBlock[] = [],
  source?: ReservationSource,
): number {
  const nights = diffDays(checkIn, checkOut);
  const activeUnits = activeUnitsOfType(typeId, units);
  const qty = activeUnits.length;
  if (nights <= 0) return qty;

  let minAvail = qty;
  for (let i = 0; i < nights; i += 1) {
    const nightIso = addDays(checkIn, i);
    if (roomBlocks.length === 0) {
      const avail = qty - bookedCountOnDate(typeId, nightIso, reservations, excludeId);
      if (avail < minAvail) {
        minAvail = avail;
      }
      continue;
    }

    let unassignedOnNight = 0;
    const reservedUnitIds = new Set<string>();
    for (const res of reservations) {
      if (excludeId && res.id === excludeId) continue;
      if (res.roomTypeId !== typeId) continue;
      if (res.checkIn <= nightIso && nightIso < res.checkOut) {
        if (res.unitId) {
          reservedUnitIds.add(res.unitId);
        } else {
          unassignedOnNight += 1;
        }
      }
    }

    let freePhysical = 0;
    for (const unit of activeUnits) {
      if (reservedUnitIds.has(unit.id)) continue;
      if (isUnitBlockedOnNight(unit.id, nightIso, checkIn, roomBlocks, source)) continue;
      freePhysical += 1;
    }

    const avail = freePhysical - unassignedOnNight;
    if (avail < minAvail) {
      minAvail = avail;
    }
  }
  return minAvail;
}

/**
 * Sprawdza, czy istnieje co najmniej 1 wolna sztuka danego typu w każdej nocy zakresu [checkIn, checkOut).
 */
export function canBookType(
  typeId: string,
  checkIn: string,
  checkOut: string,
  reservations: Reservation[],
  units: Unit[],
  excludeId?: string,
  roomBlocks: RoomBlock[] = [],
  source?: ReservationSource,
): boolean {
  if (diffDays(checkIn, checkOut) < 1) return false;
  return (
    minAvailableInRange(
      typeId,
      checkIn,
      checkOut,
      reservations,
      units,
      excludeId,
      roomBlocks,
      source,
    ) >= 1
  );
}

/**
 * Podpowiada najmniejszy typ pokoju mieszczący `guestsCount` osób, który ma wolne miejsce w terminie.
 * Jeśli żaden nie jest dostępny, zwraca najmniejszy mieszczący typ (lub pierwszy z listy, gdy żaden nie mieści).
 */
export function suggestRoomType(
  guestsCount: number,
  checkIn: string,
  checkOut: string,
  roomTypes: RoomType[],
  reservations: Reservation[],
  units: Unit[],
  excludeId?: string,
): RoomType | null {
  if (roomTypes.length === 0) return null;

  const sorted = [...roomTypes].sort(
    (a, b) => a.capacity - b.capacity || a.pricePerNight - b.pricePerNight,
  );
  const fitting = sorted.filter((t) => t.capacity >= guestsCount);
  const candidates = fitting.length > 0 ? fitting : sorted;

  const available = candidates.find((t) =>
    canBookType(t.id, checkIn, checkOut, reservations, units, excludeId),
  );
  return available ?? candidates[0];
}
