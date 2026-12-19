/**
 * Typy danych zgodne ze strukturą Beds24 API v2 (`https://api.beds24.com/v2`).
 */

export interface Beds24Unit {
  id: number;
  name: string;
}

export interface Beds24Room {
  id: number;
  propertyId: number;
  name: string;
  qty: number;
  maxPeople: number;
  rackRate?: number;
  units?: Beds24Unit[];
}

export type Beds24BookingStatus = 'confirmed' | 'new' | 'request' | 'cancelled' | 'black';

export interface Beds24Booking {
  id: number;
  propertyId: number;
  roomId: number;
  unitId?: number;
  arrival: string;
  departure: string;
  numAdult: number;
  numChild?: number;
  firstName: string;
  lastName: string;
  phone?: string;
  mobile?: string;
  notes?: string;
  status: Beds24BookingStatus;
  channel?: string;
  apiSource?: string;
  referer?: string;
}
