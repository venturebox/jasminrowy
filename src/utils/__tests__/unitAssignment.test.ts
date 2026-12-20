import { describe, expect, it } from 'vitest';
import type { Reservation, Unit } from '../../types/schedule';
import { assignUnitsForType } from '../unitAssignment';

const units: Unit[] = [
  { id: 'u1', roomTypeId: 'type-2', label: '101', floor: 'Parter', active: true },
  { id: 'u2', roomTypeId: 'type-2', label: '102', floor: 'Parter', active: true },
];

const makeRes = (
  id: string,
  checkIn: string,
  checkOut: string,
  opts: Partial<Reservation> = {},
): Reservation => ({
  id,
  roomTypeId: 'type-2',
  unitId: null,
  unitLocked: false,
  source: 'direct',
  guestName: id,
  guestPhone: '',
  guestsCount: 2,
  checkIn,
  checkOut,
  status: 'confirmed',
  notes: '',
  createdAt: '2026-01-01T00:00:00Z',
  ...opts,
});

describe('unitAssignment', () => {
  it('przetasowuje ruchome rezerwacje, żeby zmieścić nowy pobyt bez dziur', () => {
    // r1 na u1: 1-5; r2 na u2: 10-15. Nowa r3: 5-12 może wejść tylko gdy r1 i r2 zostaną ułożone bez kolizji (r1+r3 na u1? nie, 5-12 nachodzi na 10-15 jeśli na u2).
    // W praktyce: u1 ma przypięte 10-15, r1 (ruchome 1-5) było na u1, ale nowe r3 (5-12) musi wejść na u2, a r1 zostaje na u1.
    const bookings = [
      makeRes('r1', '2026-07-01', '2026-07-05', { unitId: 'u2' }),
      makeRes('r2', '2026-07-10', '2026-07-15', { unitId: 'u1', unitLocked: true }),
      makeRes('r3', '2026-07-05', '2026-07-12'),
    ];
    const result = assignUnitsForType('type-2', bookings, units);
    expect(result.unassignedIds).toEqual([]);
    const byId = Object.fromEntries(result.reservations.map((r) => [r.id, r.unitId]));
    expect(byId.r2).toBe('u1');
    expect(byId.r3).toBe('u2');
  });

  it('nie rusza przypiętej rezerwacji i trafia na listę nieprzydzielonych przy konflikcie przypięć', () => {
    const bookings = [
      makeRes('r1', '2026-07-01', '2026-07-05', { unitId: 'u1', unitLocked: true }),
      makeRes('r2', '2026-07-03', '2026-07-07', { unitId: 'u1', unitLocked: true }),
      makeRes('r3', '2026-07-03', '2026-07-07'),
    ];
    const result = assignUnitsForType('type-2', bookings, units);
    const byId = Object.fromEntries(result.reservations.map((r) => [r.id, r.unitId]));
    expect(byId.r1).toBe('u1');
    // r2 dostaje u2 (przeniesione mimo locked przez twardy konflikt z r1), więc r3 nie ma już wolnej jednostki
    expect(byId.r2).toBe('u2');
    expect(result.unassignedIds).toEqual(['r3']);
  });

  it('jest idempotentne przy ponownym uruchomieniu', () => {
    const bookings = [
      makeRes('r1', '2026-07-01', '2026-07-04'),
      makeRes('r2', '2026-07-04', '2026-07-08'),
      makeRes('r3', '2026-07-02', '2026-07-06'),
    ];
    const first = assignUnitsForType('type-2', bookings, units);
    const second = assignUnitsForType('type-2', first.reservations, units);
    expect(second.changed).toBe(false);
    expect(second.reservations).toEqual(first.reservations);
  });

  it('respektuje warunek dozwolonego źródła rezerwacji (allowedSource) przy auto-przydziale', () => {
    const blocks = [
      {
        id: 'b-1',
        unitId: 'u1',
        roomTypeId: 'type-2',
        date: '2026-07-02',
        blockType: null,
        allowedSource: 'booking_com' as const,
      },
    ];
    const bookings = [
      makeRes('r-web', '2026-07-01', '2026-07-04', { source: 'website' }),
      makeRes('r-bcom', '2026-07-01', '2026-07-04', { source: 'booking_com' }),
    ];

    const result = assignUnitsForType('type-2', bookings, units, blocks);
    const byId = Object.fromEntries(result.reservations.map((r) => [r.id, r.unitId]));
    expect(byId['r-web']).toBe('u2');
    expect(byId['r-bcom']).toBe('u1');
    expect(result.unassignedIds).toEqual([]);
  });
});
