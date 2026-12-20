import type { Reservation, RoomBlock, Unit } from '../types/schedule';
import { activeUnitsOfType, findUnitStayBlock } from './availability';
import { rangesOverlap } from './collision';

export interface UnitAssignmentResult {
  reservations: Reservation[];
  unassignedIds: string[];
  changed: boolean;
}

/**
 * Przydziela fizyczne jednostki dla rezerwacji jednego typu pokoju.
 * - Rezerwacje przypięte (`unitLocked === true`) zachowują swoją jednostkę (o ile jest aktywna i nie koliduje z inną przypiętą).
 * - Pozostałe rezerwacje układane są zachłannie po dacie zameldowania (best-fit: jednostka z najpóźniejszym wcześniejszym wymeldowaniem).
 */
export function assignUnitsForType(
  typeId: string,
  reservations: Reservation[],
  units: Unit[],
  roomBlocks: RoomBlock[] = [],
): UnitAssignmentResult {
  const activeUnits = activeUnitsOfType(typeId, units);
  const activeUnitIds = new Set(activeUnits.map((u) => u.id));

  // Mapa przypisanych interwałów na każdej aktywnej jednostce
  const scheduleByUnit = new Map<string, Reservation[]>();
  for (const unit of activeUnits) {
    scheduleByUnit.set(unit.id, []);
  }

  const nextUnitById = new Map<string, string | null>();
  const unassignedIds: string[] = [];

  const typeReservations = reservations.filter((r) => r.roomTypeId === typeId);

  // 1. Najpierw rezerwacje przypięte (lub zameldowane)
  const locked = typeReservations
    .filter((r) => r.unitLocked && r.unitId && activeUnitIds.has(r.unitId))
    .sort((a, b) => a.checkIn.localeCompare(b.checkIn) || a.id.localeCompare(b.id));

  const movable: Reservation[] = [];

  for (const res of locked) {
    const unitBookings = scheduleByUnit.get(res.unitId!)!;
    const collides = unitBookings.some((existing) =>
      rangesOverlap(res.checkIn, res.checkOut, existing.checkIn, existing.checkOut),
    );
    if (!collides) {
      unitBookings.push(res);
      nextUnitById.set(res.id, res.unitId);
    } else {
      // Konflikt dwóch przypiętych rezerwacji na tej samej jednostce — druga idzie do przydzielenia jako ruchoma
      movable.push(res);
    }
  }

  // 2. Pozostałe rezerwacje tego typu (nieprzypięte lub z nieaktywną/brakującą jednostką)
  for (const res of typeReservations) {
    if (!nextUnitById.has(res.id) && !movable.includes(res)) {
      movable.push(res);
    }
  }

  movable.sort(
    (a, b) =>
      a.checkIn.localeCompare(b.checkIn) ||
      a.checkOut.localeCompare(b.checkOut) ||
      a.id.localeCompare(b.id),
  );

  for (const res of movable) {
    let bestUnitId: string | null = null;
    let bestPrevCheckOut: string | null = null;

    for (const unit of activeUnits) {
      if (
        roomBlocks.length > 0 &&
        findUnitStayBlock(unit.id, res.checkIn, res.checkOut, roomBlocks, res.source)
      ) {
        continue;
      }
      const unitBookings = scheduleByUnit.get(unit.id)!;
      const collides = unitBookings.some((existing) =>
        rangesOverlap(res.checkIn, res.checkOut, existing.checkIn, existing.checkOut),
      );
      if (collides) continue;

      // Znajdź najpóźniejsze wymeldowanie przed (lub w dniu) checkIn tej rezerwacji
      let latestPrevOut = '';
      for (const existing of unitBookings) {
        if (existing.checkOut <= res.checkIn && existing.checkOut > latestPrevOut) {
          latestPrevOut = existing.checkOut;
        }
      }

      if (
        bestUnitId === null ||
        (latestPrevOut !== '' &&
          (bestPrevCheckOut === '' ||
            bestPrevCheckOut === null ||
            latestPrevOut > bestPrevCheckOut))
      ) {
        bestUnitId = unit.id;
        bestPrevCheckOut = latestPrevOut;
      }
    }

    if (bestUnitId !== null) {
      scheduleByUnit.get(bestUnitId)!.push(res);
      nextUnitById.set(res.id, bestUnitId);
    } else {
      nextUnitById.set(res.id, null);
      unassignedIds.push(res.id);
    }
  }

  let changed = false;
  const updatedReservations = reservations.map((res) => {
    if (res.roomTypeId !== typeId) return res;
    const assigned = nextUnitById.get(res.id) ?? null;
    if (assigned !== res.unitId) {
      changed = true;
      return { ...res, unitId: assigned };
    }
    return res;
  });

  return {
    reservations: updatedReservations,
    unassignedIds,
    changed,
  };
}

/**
 * Przelicza przydział jednostek dla wskazanych typów pokoi (lub wszystkich, gdy `typeIds` pominięte).
 */
export function reflowReservations(
  reservations: Reservation[],
  units: Unit[],
  typeIds?: string[],
  roomBlocks: RoomBlock[] = [],
): UnitAssignmentResult {
  const targetTypes =
    typeIds ?? Array.from(new Set(reservations.map((r) => r.roomTypeId)));

  let current = reservations;
  let anyChanged = false;
  const allUnassigned: string[] = [];

  for (const typeId of targetTypes) {
    const result = assignUnitsForType(typeId, current, units, roomBlocks);
    current = result.reservations;
    if (result.changed) anyChanged = true;
    allUnassigned.push(...result.unassignedIds);
  }

  return {
    reservations: current,
    unassignedIds: allUnassigned,
    changed: anyChanged,
  };
}
