import type { Reservation, RoomType, Unit } from '../types/schedule';
import { addDays, diffDays } from './dateUtils';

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
): number {
  const nights = diffDays(checkIn, checkOut);
  const qty = activeUnitsOfType(typeId, units).length;
  if (nights <= 0) return qty;

  let minAvail = qty;
  for (let i = 0; i < nights; i += 1) {
    const nightIso = addDays(checkIn, i);
    const avail = qty - bookedCountOnDate(typeId, nightIso, reservations, excludeId);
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
): boolean {
  if (diffDays(checkIn, checkOut) < 1) return false;
  return minAvailableInRange(typeId, checkIn, checkOut, reservations, units, excludeId) >= 1;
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
