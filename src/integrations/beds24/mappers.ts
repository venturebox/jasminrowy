import type {
  Reservation,
  ReservationSource,
  ReservationStatus,
  RoomType,
  Unit,
} from '../../types/schedule';
import type { Beds24Booking, Beds24BookingStatus, Beds24Room } from './types';

export function mapBeds24Status(status: Beds24BookingStatus): ReservationStatus {
  switch (status) {
    case 'confirmed':
      return 'confirmed';
    case 'new':
    case 'request':
      return 'pending';
    default:
      return 'pending';
  }
}

export function mapReservationStatusToBeds24(status: ReservationStatus): Beds24BookingStatus {
  switch (status) {
    case 'checked_in':
    case 'confirmed':
      return 'confirmed';
    case 'deposit':
    case 'pending':
      return 'new';
  }
}

export function mapBeds24Source(booking: Pick<Beds24Booking, 'channel' | 'apiSource' | 'referer'>): ReservationSource {
  const hint = `${booking.channel ?? ''} ${booking.apiSource ?? ''} ${booking.referer ?? ''}`.toLowerCase();
  if (hint.includes('booking')) return 'booking_com';
  if (hint.includes('direct') || !hint.trim()) return 'direct';
  return 'beds24';
}

export function roomTypeToBeds24Room(
  roomType: RoomType,
  units: Unit[],
  propertyId = 0,
): Beds24Room {
  const activeUnits = units.filter((u) => u.roomTypeId === roomType.id && u.active);
  return {
    id: roomType.beds24RoomId ?? 0,
    propertyId,
    name: roomType.name,
    qty: activeUnits.length,
    maxPeople: roomType.capacity,
    rackRate: roomType.pricePerNight,
    units: activeUnits.map((u) => ({
      id: u.beds24UnitId ?? 0,
      name: u.label,
    })),
  };
}

export function beds24BookingToReservation(
  booking: Beds24Booking,
  roomTypes: RoomType[],
  units: Unit[],
): Reservation | null {
  const matchedType = roomTypes.find((rt) => rt.beds24RoomId === booking.roomId);
  if (!matchedType) return null;

  const matchedUnit = booking.unitId
    ? units.find(
        (u) => u.roomTypeId === matchedType.id && u.beds24UnitId === booking.unitId,
      )
    : undefined;

  return {
    id: `b24-${booking.id}`,
    roomTypeId: matchedType.id,
    unitId: matchedUnit?.id ?? null,
    unitLocked: false,
    source: mapBeds24Source(booking),
    externalId: String(booking.id),
    guestName: `${booking.firstName} ${booking.lastName}`.trim() || 'Gość Beds24',
    guestPhone: (booking.mobile ?? booking.phone ?? '').trim(),
    guestsCount: Math.max(1, booking.numAdult + (booking.numChild ?? 0)),
    checkIn: booking.arrival,
    checkOut: booking.departure,
    status: mapBeds24Status(booking.status),
    notes: (booking.notes ?? '').trim(),
    createdAt: new Date().toISOString(),
  };
}

export function reservationToBeds24Booking(
  reservation: Reservation,
  roomTypes: RoomType[],
  units: Unit[],
  propertyId = 0,
): Partial<Beds24Booking> | null {
  const roomType = roomTypes.find((rt) => rt.id === reservation.roomTypeId);
  if (!roomType?.beds24RoomId) return null;

  const unit = reservation.unitId
    ? units.find((u) => u.id === reservation.unitId)
    : undefined;
  const [firstName, ...rest] = reservation.guestName.trim().split(/\s+/);

  return {
    id: reservation.externalId ? Number(reservation.externalId) : undefined,
    propertyId,
    roomId: roomType.beds24RoomId,
    unitId: reservation.unitLocked && unit?.beds24UnitId ? unit.beds24UnitId : undefined,
    arrival: reservation.checkIn,
    departure: reservation.checkOut,
    numAdult: reservation.guestsCount,
    firstName: firstName || 'Gość',
    lastName: rest.join(' ') || '',
    mobile: reservation.guestPhone || undefined,
    notes: reservation.notes || undefined,
    status: mapReservationStatusToBeds24(reservation.status),
  };
}
