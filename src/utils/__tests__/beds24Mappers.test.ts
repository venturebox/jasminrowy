import { describe, expect, it } from 'vitest';
import {
  beds24BookingToReservation,
  reservationToBeds24Booking,
  roomTypeToBeds24Room,
} from '../../integrations/beds24/mappers';
import type { Beds24Booking } from '../../integrations/beds24/types';
import type { RoomType, Unit } from '../../types/schedule';

const roomTypes: RoomType[] = [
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
    beds24RoomId: 1001,
  },
];

const units: Unit[] = [
  { id: 'u1', roomTypeId: 'type-2', label: '101', floor: 'Parter', active: true, beds24UnitId: 501 },
  { id: 'u2', roomTypeId: 'type-2', label: '102', floor: 'Parter', active: false, beds24UnitId: 502 },
];

describe('beds24 mappers', () => {
  it('mapuje RoomType i aktywne jednostki na Beds24Room z właściwym qty', () => {
    const b24 = roomTypeToBeds24Room(roomTypes[0], units, 99);
    expect(b24).toEqual({
      id: 1001,
      propertyId: 99,
      name: 'Pokój 2-osobowy',
      qty: 1,
      maxPeople: 2,
      rackRate: 290,
      units: [{ id: 501, name: '101' }],
    });
  });

  it('mapuje rezerwację z Booking.com przez Beds24 na model wewnętrzny i z powrotem', () => {
    const incoming: Beds24Booking = {
      id: 777,
      propertyId: 99,
      roomId: 1001,
      unitId: 501,
      arrival: '2026-08-01',
      departure: '2026-08-05',
      numAdult: 2,
      firstName: 'Anna',
      lastName: 'Nowak',
      mobile: '+48 500 000 111',
      status: 'confirmed',
      channel: 'Booking.com',
    };

    const res = beds24BookingToReservation(incoming, roomTypes, units);
    expect(res).not.toBeNull();
    expect(res?.source).toBe('booking_com');
    expect(res?.roomTypeId).toBe('type-2');
    expect(res?.unitId).toBe('u1');
    expect(res?.externalId).toBe('777');

    const outgoing = reservationToBeds24Booking(
      { ...res!, unitLocked: true },
      roomTypes,
      units,
      99,
    );
    expect(outgoing?.roomId).toBe(1001);
    expect(outgoing?.unitId).toBe(501);
    expect(outgoing?.arrival).toBe('2026-08-01');
    expect(outgoing?.departure).toBe('2026-08-05');
  });
});
