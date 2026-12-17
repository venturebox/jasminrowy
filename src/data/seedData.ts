import type { Reservation, Room } from '../types/schedule';
import { addDays, todayIso } from '../utils/dateUtils';

export const SEED_ROOMS: Room[] = [
  {
    id: 'room-101',
    name: 'Pokój 101 — Jaśmin',
    category: '2-osobowy',
    capacity: 2,
    pricePerNight: 280,
    floor: 'Parter',
  },
  {
    id: 'room-102',
    name: 'Pokój 102 — Lawenda',
    category: '2-osobowy',
    capacity: 2,
    pricePerNight: 290,
    floor: 'Parter',
  },
  {
    id: 'room-103',
    name: 'Pokój 103 — Mięta',
    category: '3-osobowy',
    capacity: 3,
    pricePerNight: 360,
    floor: 'Parter',
  },
  {
    id: 'room-201',
    name: 'Pokój 201 — Słoneczny',
    category: '2-osobowy',
    capacity: 2,
    pricePerNight: 310,
    floor: 'I piętro',
  },
  {
    id: 'room-202',
    name: 'Pokój 202 — Sosnowy',
    category: '3-osobowy',
    capacity: 3,
    pricePerNight: 380,
    floor: 'I piętro',
  },
  {
    id: 'room-203',
    name: 'Apartament 203 — Tarasowy',
    category: 'Apartament',
    capacity: 4,
    pricePerNight: 520,
    floor: 'I piętro',
  },
  {
    id: 'room-301',
    name: 'Apartament 301 — Panorama',
    category: 'Apartament',
    capacity: 5,
    pricePerNight: 590,
    floor: 'Poddasze',
  },
  {
    id: 'room-401',
    name: 'Domek Ogrodowy',
    category: 'Domek',
    capacity: 6,
    pricePerNight: 720,
    floor: 'Ogród',
  },
];

/**
 * Generuje przykładowe rezerwacje relatywnie do dzisiejszej daty,
 * w tym dwa przypadki zmiany turnusu tego samego dnia (np. room-101 i room-203).
 */
export function createSeedReservations(baseDateIso: string = todayIso()): Reservation[] {
  const created = new Date().toISOString();
  const d = (offset: number) => addDays(baseDateIso, offset);

  return [
    // Pokój 101: zmiana turnusu tego samego dnia (offset +2)
    {
      id: 'seed-1',
      roomId: 'room-101',
      guestName: 'Marta Kwiatkowska',
      guestPhone: '+48 502 140 821',
      guestsCount: 2,
      checkIn: d(-2),
      checkOut: d(2),
      status: 'checked_in',
      notes: 'Późniejsze śniadanie w sobotę.',
      createdAt: created,
    },
    {
      id: 'seed-2',
      roomId: 'room-101',
      guestName: 'Piotr Zieliński',
      guestPhone: '+48 601 339 102',
      guestsCount: 2,
      checkIn: d(2),
      checkOut: d(6),
      status: 'confirmed',
      notes: 'Przyjazd ok. 15:00, miejsce parkingowe.',
      createdAt: created,
    },
    {
      id: 'seed-3',
      roomId: 'room-101',
      guestName: 'Karolina Mazur',
      guestPhone: '+48 512 884 210',
      guestsCount: 2,
      checkIn: d(9),
      checkOut: d(13),
      status: 'deposit',
      notes: 'Zaliczka 30% opłacona przelewem.',
      createdAt: created,
    },

    // Pokój 102
    {
      id: 'seed-4',
      roomId: 'room-102',
      guestName: 'Tomasz Wiśniewski',
      guestPhone: '+48 608 441 903',
      guestsCount: 2,
      checkIn: d(0),
      checkOut: d(4),
      status: 'checked_in',
      notes: '',
      createdAt: created,
    },
    {
      id: 'seed-5',
      roomId: 'room-102',
      guestName: 'Magdalena Kaczmarek',
      guestPhone: '+48 509 712 456',
      guestsCount: 1,
      checkIn: d(6),
      checkOut: d(10),
      status: 'pending',
      notes: 'Oczekuje na potwierdzenie wpłaty.',
      createdAt: created,
    },

    // Pokój 103
    {
      id: 'seed-6',
      roomId: 'room-103',
      guestName: 'Rodzina Kamińskich',
      guestPhone: '+48 504 221 778',
      guestsCount: 3,
      checkIn: d(1),
      checkOut: d(7),
      status: 'confirmed',
      notes: 'Łóżeczko turystyczne dla dziecka.',
      createdAt: created,
    },

    // Pokój 201
    {
      id: 'seed-7',
      roomId: 'room-201',
      guestName: 'Michał Lewandowski',
      guestPhone: '+48 692 110 534',
      guestsCount: 2,
      checkIn: d(-1),
      checkOut: d(3),
      status: 'checked_in',
      notes: '',
      createdAt: created,
    },
    {
      id: 'seed-8',
      roomId: 'room-201',
      guestName: 'Ewa Dąbrowska',
      guestPhone: '+48 507 663 190',
      guestsCount: 2,
      checkIn: d(5),
      checkOut: d(9),
      status: 'deposit',
      notes: 'Pokój z widokiem na ogród.',
      createdAt: created,
    },

    // Pokój 202
    {
      id: 'seed-9',
      roomId: 'room-202',
      guestName: 'Krzysztof Wójcik',
      guestPhone: '+48 660 801 234',
      guestsCount: 3,
      checkIn: d(3),
      checkOut: d(8),
      status: 'confirmed',
      notes: 'Pobyt ze śniadaniami.',
      createdAt: created,
    },

    // Apartament 203: druga zmiana turnusu tego samego dnia (offset +5)
    {
      id: 'seed-10',
      roomId: 'room-203',
      guestName: 'Joanna Szymańska',
      guestPhone: '+48 515 900 311',
      guestsCount: 4,
      checkIn: d(-1),
      checkOut: d(5),
      status: 'checked_in',
      notes: 'Faktura VAT na firmę.',
      createdAt: created,
    },
    {
      id: 'seed-11',
      roomId: 'room-203',
      guestName: 'Paweł Kozłowski',
      guestPhone: '+48 603 449 870',
      guestsCount: 4,
      checkIn: d(5),
      checkOut: d(11),
      status: 'confirmed',
      notes: 'Przyjazd z małym psem (opłata dodatkowa).',
      createdAt: created,
    },

    // Apartament 301
    {
      id: 'seed-12',
      roomId: 'room-301',
      guestName: 'Agnieszka Jankowska',
      guestPhone: '+48 501 774 622',
      guestsCount: 5,
      checkIn: d(2),
      checkOut: d(9),
      status: 'deposit',
      notes: '',
      createdAt: created,
    },

    // Domek Ogrodowy
    {
      id: 'seed-13',
      roomId: 'room-401',
      guestName: 'Marek Piotrowski',
      guestPhone: '+48 600 512 998',
      guestsCount: 6,
      checkIn: d(0),
      checkOut: d(6),
      status: 'confirmed',
      notes: 'Grill i drewno do kominka na start.',
      createdAt: created,
    },
    {
      id: 'seed-14',
      roomId: 'room-401',
      guestName: 'Natalia Grabowska',
      guestPhone: '+48 518 230 411',
      guestsCount: 5,
      checkIn: d(8),
      checkOut: d(14),
      status: 'pending',
      notes: 'Rezerwacja wstępna — potwierdzenie do piątku.',
      createdAt: created,
    },
  ];
}
