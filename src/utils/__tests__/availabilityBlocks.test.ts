import { describe, expect, it } from 'vitest';
import { computeRoomAvailability } from '../../../lib/availability-core';

describe('computeRoomAvailability', () => {
  const baseInput = {
    slug: 'pokoj-dwuosobowy',
    roomTypeId: 'type-double',
    fallbackTotalUnits: 2,
    basePricePerNight: 290,
    checkIn: '2027-01-10',
    checkOut: '2027-01-13',
    activeUnitIds: ['u-1', 'u-2'],
    reservations: [],
    blocks: [],
    dailyRatesByDate: {},
  };

  it('returns available when units are free and applies daily rates', () => {
    const res = computeRoomAvailability({
      ...baseInput,
      dailyRatesByDate: { '2027-01-11': 350 },
    });

    expect(res.isBookable).toBe(true);
    expect(res.availableUnits).toBe(2);
    expect(res.nights).toBe(3);
    expect(res.totalPrice).toBe(290 + 350 + 290);
    expect(res.status).toBe('limited'); // <= 2 free units
  });

  it('blocks stay when all free units have checkin_closed on checkIn date', () => {
    const res = computeRoomAvailability({
      ...baseInput,
      blocks: [
        { unitId: 'u-1', date: '2027-01-10', blockType: 'checkin_closed' },
        { unitId: 'u-2', date: '2027-01-10', blockType: 'checkin_closed' },
      ],
    });

    expect(res.isBookable).toBe(false);
    expect(res.status).toBe('checkin_blocked');
    expect(res.availableUnits).toBe(0);
  });

  it('allows stay when checkin_closed is on a middle night, not checkIn', () => {
    const res = computeRoomAvailability({
      ...baseInput,
      blocks: [
        { unitId: 'u-1', date: '2027-01-11', blockType: 'checkin_closed' },
      ],
    });

    expect(res.isBookable).toBe(true);
    expect(res.availableUnits).toBe(2);
  });

  it('blocks unit when closed block falls anywhere in stay range', () => {
    const res = computeRoomAvailability({
      ...baseInput,
      blocks: [
        { unitId: 'u-1', date: '2027-01-12', blockType: 'closed' },
      ],
      reservations: [
        { unitId: 'u-2', checkIn: '2027-01-11', checkOut: '2027-01-14' },
      ],
    });

    expect(res.isBookable).toBe(false);
    expect(res.status).toBe('sold_out');
  });

  it('subtracts unassigned website reservations from free units', () => {
    const res = computeRoomAvailability({
      ...baseInput,
      reservations: [
        { unitId: null, checkIn: '2027-01-10', checkOut: '2027-01-12' },
        { unitId: null, checkIn: '2027-01-11', checkOut: '2027-01-13' },
      ],
    });

    expect(res.isBookable).toBe(false);
    expect(res.availableUnits).toBe(0);
    expect(res.status).toBe('sold_out');
  });

  it('excludes unit restricted to booking_com from website search but allows booking_com', () => {
    const blocks = [
      {
        unitId: 'u-1',
        date: '2027-01-11',
        blockType: null,
        allowedSource: 'booking_com' as const,
      },
    ];

    const webRes = computeRoomAvailability({
      ...baseInput,
      bookingSource: 'website',
      blocks,
    });
    expect(webRes.isBookable).toBe(true);
    expect(webRes.availableUnits).toBe(1);

    const bookingComRes = computeRoomAvailability({
      ...baseInput,
      bookingSource: 'booking_com',
      blocks,
    });
    expect(bookingComRes.isBookable).toBe(true);
    expect(bookingComRes.availableUnits).toBe(2);
  });

  it('returns sold_out with channel message when all units are restricted to another source', () => {
    const res = computeRoomAvailability({
      ...baseInput,
      bookingSource: 'website',
      blocks: [
        { unitId: 'u-1', date: '2027-01-10', blockType: null, allowedSource: 'booking_com' },
        { unitId: 'u-2', date: '2027-01-10', blockType: null, allowedSource: 'direct' },
      ],
    });

    expect(res.isBookable).toBe(false);
    expect(res.availableUnits).toBe(0);
    expect(res.status).toBe('sold_out');
    expect(res.statusMessage).toContain('inny kanał');
  });
});
