import type { Room } from '../types/schedule';

export interface RoomGroup {
  key: string;
  label: string;
  rooms: Room[];
}

function getRoomGroupMeta(room: Room): { key: string; label: string; order: number } {
  if (room.category === 'Apartament') {
    return { key: 'apartments', label: 'Apartamenty', order: 100 };
  }
  if (room.category === 'Domek') {
    return { key: 'cottages', label: 'Domki', order: 200 };
  }
  return {
    key: `rooms-${room.capacity}`,
    label: `Pokoje ${room.capacity}-osobowe`,
    order: room.capacity,
  };
}

/**
 * Grupuje pokoje według liczby miejsc (rosnąco), a apartamenty i domki
 * wydziela do osobnych sekcji na końcu listy.
 */
export function groupRooms(rooms: Room[]): RoomGroup[] {
  const buckets = new Map<string, { label: string; order: number; rooms: Room[] }>();

  for (const room of rooms) {
    const meta = getRoomGroupMeta(room);
    const existing = buckets.get(meta.key);
    if (existing) {
      existing.rooms.push(room);
    } else {
      buckets.set(meta.key, {
        label: meta.label,
        order: meta.order,
        rooms: [room],
      });
    }
  }

  return Array.from(buckets.entries())
    .sort(([, a], [, b]) => a.order - b.order)
    .map(([key, bucket]) => ({
      key,
      label: bucket.label,
      rooms: [...bucket.rooms].sort((a, b) => a.capacity - b.capacity || a.name.localeCompare(b.name, 'pl')),
    }));
}
