import type {
  DailyRatesMap,
  Reservation,
  RoomAmenity,
  RoomBedConfig,
  RoomCategory,
  RoomType,
  Unit,
} from '../types/schedule';

export interface LegacyRoom {
  id: string;
  name: string;
  category: RoomCategory;
  capacity: number;
  pricePerNight: number;
  floor?: string;
  areaSqm?: number;
  shortDescription?: string;
  description?: string;
  beds?: RoomBedConfig[];
  amenities?: RoomAmenity[];
}

export interface LegacyReservation extends Omit<Reservation, 'roomTypeId' | 'unitId' | 'unitLocked' | 'source'> {
  roomId?: string;
  roomTypeId?: string;
  unitId?: string | null;
  unitLocked?: boolean;
  source?: Reservation['source'];
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted[mid];
}

function extractUnitLabel(roomName: string, fallbackIndex: number): string {
  const numMatch = roomName.match(/\b(\d{2,4}[A-Za-z]?)\b/);
  if (numMatch) return numMatch[1];
  return roomName.trim() || String(fallbackIndex + 1);
}

function defaultTypeName(category: RoomCategory, capacity: number, firstName: string): string {
  if (category === '2-osobowy' || category === '3-osobowy') {
    return `Pokój ${capacity}-osobowy`;
  }
  if (category === 'Apartament') {
    return `Apartament ${capacity}-osobowy`;
  }
  return firstName || `Domek ${capacity}-osobowy`;
}

export interface MigrationResult {
  roomTypes: RoomType[];
  units: Unit[];
  reservations: Reservation[];
  dailyRates: DailyRatesMap;
}

/**
 * Migruje dane ze schematu v1 (pokój = jednostka z własną ceną)
 * na schemat v2 (typ pokoju + fizyczne jednostki).
 */
export function migrateV1ToV2(
  legacyRooms: LegacyRoom[],
  legacyReservations: LegacyReservation[],
  legacyDailyRates: DailyRatesMap,
): MigrationResult {
  const groups = new Map<string, LegacyRoom[]>();

  for (const room of legacyRooms) {
    const key = `${room.category}::${room.capacity}`;
    const list = groups.get(key) ?? [];
    list.push(room);
    groups.set(key, list);
  }

  const roomTypes: RoomType[] = [];
  const units: Unit[] = [];
  const oldRoomToTypeId = new Map<string, string>();
  const oldRoomToUnitId = new Map<string, string>();

  let typeIndex = 1;
  for (const [, groupRooms] of groups) {
    const first = groupRooms[0];
    const typeId = `migrated-type-${typeIndex++}`;
    roomTypes.push({
      id: typeId,
      name: defaultTypeName(first.category, first.capacity, first.name),
      category: first.category,
      capacity: Math.max(1, first.capacity),
      pricePerNight: Math.max(1, median(groupRooms.map((r) => r.pricePerNight))),
      areaSqm: Math.max(1, median(groupRooms.map((r) => r.areaSqm ?? 22))),
      shortDescription: (first.shortDescription ?? '').trim(),
      description: (first.description ?? '').trim(),
      beds: first.beds ?? [{ type: 'double', count: 1 }],
      amenities: first.amenities ?? [],
    });

    groupRooms.forEach((room, idx) => {
      const unitId = `unit-${room.id}`;
      units.push({
        id: unitId,
        roomTypeId: typeId,
        label: extractUnitLabel(room.name, idx),
        floor: (room.floor ?? 'Parter').trim() || 'Parter',
        active: true,
      });
      oldRoomToTypeId.set(room.id, typeId);
      oldRoomToUnitId.set(room.id, unitId);
    });
  }

  const fallbackTypeId = roomTypes[0]?.id ?? 'type-2';

  const reservations: Reservation[] = legacyReservations.map((res) => {
    const oldRoomId = res.roomId ?? '';
    const roomTypeId = res.roomTypeId ?? oldRoomToTypeId.get(oldRoomId) ?? fallbackTypeId;
    const unitId =
      res.unitId !== undefined ? res.unitId : (oldRoomToUnitId.get(oldRoomId) ?? null);
    return {
      id: res.id,
      roomTypeId,
      unitId,
      unitLocked: res.unitLocked ?? res.status === 'checked_in',
      source: res.source ?? 'direct',
      externalId: res.externalId,
      guestId: res.guestId,
      guestName: res.guestName,
      guestPhone: res.guestPhone,
      guestsCount: res.guestsCount,
      checkIn: res.checkIn,
      checkOut: res.checkOut,
      status: res.status,
      notes: res.notes,
      finance: res.finance,
      createdAt: res.createdAt,
    };
  });

  const dailyRates: DailyRatesMap = {};
  for (const [oldRoomId, ratesByDate] of Object.entries(legacyDailyRates)) {
    const targetTypeId = oldRoomToTypeId.get(oldRoomId);
    if (!targetTypeId) continue;
    dailyRates[targetTypeId] = {
      ...ratesByDate,
      ...(dailyRates[targetTypeId] ?? {}),
    };
  }

  return { roomTypes, units, reservations, dailyRates };
}
