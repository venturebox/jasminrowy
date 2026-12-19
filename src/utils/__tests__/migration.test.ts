import { describe, expect, it } from 'vitest';
import { migrateV1ToV2, type LegacyReservation, type LegacyRoom } from '../migration';

describe('migrateV1ToV2', () => {
  const legacyRooms: LegacyRoom[] = [
    { id: 'r1', name: 'Pokój 101 — Jaśmin', category: '2-osobowy', capacity: 2, pricePerNight: 280, floor: 'Parter' },
    { id: 'r2', name: 'Pokój 102 — Lawenda', category: '2-osobowy', capacity: 2, pricePerNight: 290, floor: 'Parter' },
    { id: 'r3', name: 'Pokój 201 — Słoneczny', category: '2-osobowy', capacity: 2, pricePerNight: 310, floor: 'I piętro' },
    { id: 'r4', name: 'Domek Ogrodowy', category: 'Domek', capacity: 6, pricePerNight: 720, floor: 'Ogród' },
  ];

  const legacyReservations: LegacyReservation[] = [
    {
      id: 'res-1',
      roomId: 'r1',
      guestName: 'Anna',
      guestPhone: '500',
      guestsCount: 2,
      checkIn: '2026-07-01',
      checkOut: '2026-07-05',
      status: 'checked_in',
      notes: '',
      createdAt: '2026-06-01',
    },
    {
      id: 'res-2',
      roomId: 'r2',
      guestName: 'Jan',
      guestPhone: '600',
      guestsCount: 2,
      checkIn: '2026-07-06',
      checkOut: '2026-07-10',
      status: 'confirmed',
      notes: '',
      createdAt: '2026-06-01',
    },
  ];

  it('łączy pokoje tej samej kategorii i pojemności w jeden typ z medianą ceny i tworzy jednostki', () => {
    const result = migrateV1ToV2(legacyRooms, legacyReservations, {
      r1: { '2026-07-15': 350 },
    });

    expect(result.roomTypes).toHaveLength(2);
    const type2 = result.roomTypes.find((t) => t.capacity === 2)!;
    expect(type2.pricePerNight).toBe(290);

    const units2 = result.units.filter((u) => u.roomTypeId === type2.id);
    expect(units2.map((u) => u.label)).toEqual(['101', '102', '201']);

    expect(result.reservations[0].roomTypeId).toBe(type2.id);
    expect(result.reservations[0].unitLocked).toBe(true); // checked_in
    expect(result.reservations[1].unitLocked).toBe(false); // confirmed
    expect(result.dailyRates[type2.id]).toEqual({ '2026-07-15': 350 });
  });
});
