import { describe, expect, it } from 'vitest';
import type { Reservation, RoomBlock, RoomType, Unit } from '../../types/schedule';
import {
  buildFinanceCsv,
  buildFinanceDashboardData,
  resolvePeriodRange,
} from '../financeDashboard';

const ROOM_TYPES: RoomType[] = [
  {
    id: 'rt-1',
    name: 'Pokój 2-osobowy',
    category: '2-osobowy',
    capacity: 2,
    pricePerNight: 300,
    areaSqm: 20,
    shortDescription: '',
    description: '',
    beds: [],
    amenities: [],
  },
  {
    id: 'rt-2',
    name: 'Apartament',
    category: 'Apartament',
    capacity: 4,
    pricePerNight: 500,
    areaSqm: 45,
    shortDescription: '',
    description: '',
    beds: [],
    amenities: [],
  },
];

const UNITS: Unit[] = [
  { id: 'u-1', roomTypeId: 'rt-1', label: '101', floor: '1', active: true },
  { id: 'u-2', roomTypeId: 'rt-2', label: 'A1', floor: '2', active: true },
  { id: 'u-3', roomTypeId: 'rt-1', label: '102', floor: '1', active: false },
];

const RESERVATIONS: Reservation[] = [
  {
    id: 'res-1',
    roomTypeId: 'rt-1',
    unitId: 'u-1',
    unitLocked: true,
    source: 'booking_com',
    guestName: 'Jan Kowalski',
    guestPhone: '500100200',
    guestsCount: 2,
    checkIn: '2026-07-01',
    checkOut: '2026-07-05', // 4 noce * 300 = 1200 zł
    status: 'confirmed',
    notes: '',
    finance: {
      paymentStatus: 'paid',
      paidAmount: 1200,
      paymentMethod: 'transfer',
      paidAt: '2026-07-01',
      invoice: null,
    },
    createdAt: '2026-06-15T10:00:00Z',
  },
  {
    id: 'res-2',
    roomTypeId: 'rt-2',
    unitId: 'u-2',
    unitLocked: true,
    source: 'direct',
    guestName: 'Anna Nowak',
    guestPhone: '600200300',
    guestsCount: 3,
    // Przełom lipca i sierpnia: 2 noce w lipcu (30, 31), 2 noce w sierpniu (1, 2)
    checkIn: '2026-07-30',
    checkOut: '2026-08-03', // 4 noce * 500 = 2000 zł
    status: 'deposit',
    notes: '',
    finance: {
      paymentStatus: 'partial',
      paidAmount: 800,
      paymentMethod: 'blik',
      paidAt: '2026-07-10',
      invoice: null,
    },
    createdAt: '2026-07-01T10:00:00Z',
  },
  {
    id: 'res-3',
    roomTypeId: 'rt-1',
    unitId: 'u-1',
    unitLocked: false,
    source: 'website',
    guestName: 'Piotr Zieliński',
    guestPhone: '700300400',
    guestsCount: 2,
    checkIn: '2026-07-10',
    checkOut: '2026-07-12', // 2 noce * 300 = 600 zł
    status: 'pending',
    notes: '',
    finance: {
      paymentStatus: 'unpaid',
      paidAmount: 0,
      paymentMethod: null,
      paidAt: '',
      invoice: null,
    },
    createdAt: '2026-07-02T10:00:00Z',
  },
];

describe('financeDashboard', () => {
  it('resolves period ranges correctly', () => {
    const cur = resolvePeriodRange('current_month', '2026-07-15');
    expect(cur.startIso).toBe('2026-07-01');
    expect(cur.endExclusiveIso).toBe('2026-08-01');

    const prev = resolvePeriodRange('prev_month', '2026-07-15');
    expect(prev.startIso).toBe('2026-06-01');
    expect(prev.endExclusiveIso).toBe('2026-07-01');

    const year = resolvePeriodRange('current_year', '2026-07-15');
    expect(year.startIso).toBe('2026-01-01');
    expect(year.endExclusiveIso).toBe('2027-01-01');

    const all = resolvePeriodRange('all_time', '2026-07-15');
    expect(all.startIso).toBeNull();
    expect(all.endExclusiveIso).toBeNull();
  });

  it('calculates pro-rata revenue, payments, ADR, and RevPAR for a month', () => {
    const blocks: RoomBlock[] = [
      { id: 'b-1', unitId: 'u-1', roomTypeId: 'rt-1', date: '2026-07-20', blockType: 'closed' },
      { id: 'b-2', unitId: 'u-1', roomTypeId: 'rt-1', date: '2026-07-21', blockType: 'closed' },
    ];
    const range = resolvePeriodRange('current_month', '2026-07-15');
    const data = buildFinanceDashboardData({
      reservations: RESERVATIONS,
      roomTypes: ROOM_TYPES,
      units: UNITS,
      roomBlocks: blocks,
      range,
      referenceIso: '2026-07-15',
    });

    // Lipiec:
    // res-1: 4 noce = 1200 zł, wpłacono 1200 zł
    // res-2: 2 noce w lipcu (z 4) = 1000 zł, wpłacono proporcjonalnie 400 zł
    // res-3: 2 noce = 600 zł, wpłacono 0 zł
    expect(data.kpi.soldNights).toBe(8);
    expect(data.kpi.totalValueGross).toBe(2800);
    expect(data.kpi.paidAmount).toBe(1600);
    expect(data.kpi.outstandingAmount).toBe(1200);
    expect(data.kpi.adr).toBe(350); // 2800 / 8
    expect(data.kpi.reservationsCount).toBe(3);
    expect(data.kpi.paidCount).toBe(1);
    expect(data.kpi.partialCount).toBe(1);
    expect(data.kpi.unpaidCount).toBe(1);

    // 2 aktywne jednostki * 31 dni = 62 - 2 blokady = 60 dostępnych noclegów
    expect(data.kpi.availableRoomNights).toBe(60);
    expect(data.kpi.occupancyPercent).toBe(13); // round(8/60 * 100)
    expect(data.kpi.revpar).toBe(46.67); // round(2800 / 60 * 100) / 100

    expect(data.bySource[0].source).toBe('booking_com');
    expect(data.bySource[0].revenue).toBe(1200);
    expect(data.byPaymentMethod.map((m) => m.method)).toEqual(['transfer', 'blik']);
    expect(data.monthlyTrend).toHaveLength(6);
  });

  it('handles empty reservations gracefully', () => {
    const range = resolvePeriodRange('current_month', '2026-07-15');
    const data = buildFinanceDashboardData({
      reservations: [],
      roomTypes: ROOM_TYPES,
      units: UNITS,
      range,
      referenceIso: '2026-07-15',
    });

    expect(data.kpi.totalValueGross).toBe(0);
    expect(data.kpi.paidAmount).toBe(0);
    expect(data.kpi.adr).toBe(0);
    expect(data.rows).toHaveLength(0);
  });

  it('exports CSV with UTF-8 BOM and semicolon delimiter', () => {
    const range = resolvePeriodRange('all_time', '2026-07-15');
    const data = buildFinanceDashboardData({
      reservations: RESERVATIONS,
      roomTypes: ROOM_TYPES,
      units: UNITS,
      range,
      referenceIso: '2026-07-15',
    });

    const csv = buildFinanceCsv(data.rows);
    expect(csv.startsWith('\uFEFFID;Gość;Pokój;')).toBe(true);
    expect(csv).toContain('Jan Kowalski');
    expect(csv).toContain('1200,00');
  });
});
