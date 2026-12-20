import type { RoomType } from '../types/schedule';

export interface RoomTypeGroup {
  key: string;
  label: string;
  roomTypes: RoomType[];
}

function getRoomGroupMeta(roomType: RoomType): { key: string; label: string; order: number } {
  if (roomType.category === '2-osobowy') {
    return {
      key: 'double-extra',
      label: 'Pokój dwuosobowy + dostawka (2+1)',
      order: 1,
    };
  }
  if (roomType.category === '3-osobowy') {
    return {
      key: 'triple-separate',
      label: 'Pokój Trzyosobowy (3 osobne łóżka)',
      order: 2,
    };
  }
  if (roomType.category === 'Apartament') {
    return { key: 'apartments', label: 'Apartamenty (6 osobowy)', order: 3 };
  }
  if (roomType.category === 'Domek') {
    return { key: 'cottages', label: 'Domki', order: 4 };
  }
  return {
    key: `rooms-${roomType.capacity}`,
    label: `Pokoje ${roomType.capacity}-osobowe`,
    order: 10 + roomType.capacity,
  };
}

/**
 * Grupuje typy pokoi na 3 główne podgrupy (2+1, 3 osobne łóżka, Apartamenty 6-osobowe)
 * oraz ewentualne domki na końcu listy.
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
    .map(([key, bucket]) => {
      const sortedRoomTypes = [...bucket.roomTypes].sort(
        (a, b) => a.capacity - b.capacity || a.name.localeCompare(b.name, 'pl'),
      );
      return {
        key,
        label: sortedRoomTypes.length === 1 ? sortedRoomTypes[0].name : bucket.label,
        roomTypes: sortedRoomTypes,
      };
    });
}
