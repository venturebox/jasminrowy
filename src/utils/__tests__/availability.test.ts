import { describe, expect, it } from 'vitest';
import type { Reservation, RoomType, Unit } from '../../types/schedule';
import {
  activeUnitsOfType,
  availableCountOnDate,
  bookedCountOnDate,
  canBookType,
  minAvailableInRange,
  suggestRoomType,
} from '../availability';

const types: RoomType[] = [
  {
    id: 'type-2',
    name: 'Pokój 2-osobowy',
    category: '2-osobowy',
    capacity: 2,
    pricePerNight: 290,
    areaSqm: 22,
    shortDescription: '',
    description: '',
    beds: [{ type: 'double', count: 1 }],
    amenities: [],
  },
  {
    id: 'type-3',
    name: 'Pokój 3-osobowy',
    category: '3-osobowy',
    capacity: 3,
    pricePerNight: 370,
    areaSqm: 27,
    shortDescription: '',
    description: '',
    beds: [{ type: 'double', count: 1 }],
    amenities: [],
  },
  {
    id: 'type-4',
    name: 'Apartament 4-osobowy',
    category: 'Apartament',
    capacity: 4,
    pricePerNight: 520,
    areaSqm: 44,
    shortDescription: '',
    description: '',
    beds: [{ type: 'double', count: 1 }],
    amenities: [],
  },
];

const units: Unit[] = [
  { id: 'u1', roomTypeId: 'type-2', label: '101', floor: 'Parter', active: true },
  { id: 'u2', roomTypeId: 'type-2', label: '102', floor: 'Parter', active: true },
  { id: 'u3', roomTypeId: 'type-2', label: '201', floor: 'I piętro', active: false },
  { id: 'u4', roomTypeId: 'type-3', label: '103', floor: 'Parter', active: true },
  { id: 'u5', roomTypeId: 'type-4', label: '203', floor: 'I piętro', active: true },
];

const res = (
  id: string,
  roomTypeId: string,
  checkIn: string,
  checkOut: string,
): Reservation => ({
  id,
  roomTypeId,
  unitId: null,
  unitLocked: false,
  source: 'direct',
  guestName: 'Test',
  guestPhone: '',
  guestsCount: 2,
  checkIn,
  checkOut,
  status: 'confirmed',
  notes: '',
  createdAt: '2026-01-01T00:00:00Z',
});

describe('availability', () => {
  it('liczy tylko aktywne jednostki typu', () => {
    expect(activeUnitsOfType('type-2', units).map((u) => u.id)).toEqual(['u1', 'u2']);
  });

  it('traktuje dzień wymeldowania jako wolny', () => {
    const bookings = [res('r1', 'type-2', '2026-07-01', '2026-07-05')];
    expect(bookedCountOnDate('type-2', '2026-07-04', bookings)).toBe(1);
    expect(bookedCountOnDate('type-2', '2026-07-05', bookings)).toBe(0);
    expect(availableCountOnDate('type-2', '2026-07-05', bookings, units)).toBe(2);
  });

  it('blokuje typ gdy wszystkie aktywne jednostki są zajęte choćby jedną noc', () => {
    const bookings = [
      res('r1', 'type-2', '2026-07-01', '2026-07-05'),
      res('r2', 'type-2', '2026-07-03', '2026-07-07'),
    ];
    expect(minAvailableInRange('type-2', '2026-07-02', '2026-07-04', bookings, units)).toBe(0);
    expect(canBookType('type-2', '2026-07-02', '2026-07-04', bookings, units)).toBe(false);
    expect(canBookType('type-2', '2026-07-05', '2026-07-08', bookings, units)).toBe(true);
    expect(canBookType('type-2', '2026-07-02', '2026-07-04', bookings, units, 'r1')).toBe(true);
  });

  it('podpowiada najmniejszy dostępny typ dla liczby gości, a przy braku przechodzi na większy', () => {
    const bookings = [res('r1', 'type-3', '2026-07-10', '2026-07-15')];
    // 3 osoby: type-3 zajęty, więc podpowiada type-4
    expect(
      suggestRoomType(3, '2026-07-10', '2026-07-12', types, bookings, units)?.id,
    ).toBe('type-4');
    // 2 osoby: type-2 wolny
    expect(
      suggestRoomType(2, '2026-07-10', '2026-07-12', types, bookings, units)?.id,
    ).toBe('type-2');
  });
});
