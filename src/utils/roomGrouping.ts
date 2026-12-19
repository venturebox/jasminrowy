import type { RoomType } from '../types/schedule';

export interface RoomTypeGroup {
  key: string;
  label: string;
  roomTypes: RoomType[];
}

function getRoomGroupMeta(roomType: RoomType): { key: string; label: string; order: number } {
  if (roomType.category === 'Apartament') {
    return { key: 'apartments', label: 'Apartamenty', order: 100 };
  }
  if (roomType.category === 'Domek') {
    return { key: 'cottages', label: 'Domki', order: 200 };
  }
  return {
    key: `rooms-${roomType.capacity}`,
    label: `Pokoje ${roomType.capacity}-osobowe`,
    order: roomType.capacity,
  };
}

/**
 * Grupuje typy pokoi według liczby miejsc (rosnąco), a apartamenty i domki
 * wydziela do osobnych sekcji na końcu listy.
 */
export function groupRoomTypes(roomTypes: RoomType[]): RoomTypeGroup[] {
  const buckets = new Map<string, { label: string; order: number; roomTypes: RoomType[] }>();

  for (const roomType of roomTypes) {
    const meta = getRoomGroupMeta(roomType);
    const existing = buckets.get(meta.key);
    if (existing) {
      existing.roomTypes.push(roomType);
    } else {
      buckets.set(meta.key, {
        label: meta.label,
        order: meta.order,
        roomTypes: [roomType],
      });
    }
  }

  return Array.from(buckets.entries())
    .sort(([, a], [, b]) => a.order - b.order)
    .map(([key, bucket]) => ({
      key,
      label: bucket.label,
      roomTypes: [...bucket.roomTypes].sort(
        (a, b) => a.capacity - b.capacity || a.name.localeCompare(b.name, 'pl'),
      ),
    }));
}
