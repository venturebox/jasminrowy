import { describe, expect, it } from 'vitest';
import { computeBarInteraction } from '../barDrag';
import { calculateBarGeometry } from '../barGeometry';
import { findUnitConflict, isStayStarted, rangesOverlap, validateReservationInput } from '../collision';
import {
  addDays,
  addMonthsToFirstOfMonth,
  diffDays,
  getDateRange,
  getDaysInMonth,
  getFirstOfMonthIso,
  groupDatesByMonth,
} from '../dateUtils';
import {
  calculateVatBreakdown,
  generateNextInvoiceNumber,
  getDisabledReservationStatuses,
  resolveReservationFinance,
  syncReservationStatusWithPayment,
} from '../finance';
import {
  deriveGuestsFromReservations,
  filterGuests,
  hasExactGuestMatch,
  splitFullName,
} from '../guestSearch';
import {
  calculateGuestProfileStats,
  getGuestReservations,
  splitGuestReservations,
} from '../guestStats';
import { calculateMonthlyOccupancy, countBlockedNightsInMonth } from '../occupancy';
import { calculateStayPrice, getNightPrice } from '../pricing';
import { groupRoomTypes } from '../roomGrouping';
import {
  isDateAvailableForCheckIn,
  resolveDragRange,
  suggestStayRange,
} from '../slotSuggestion';
import { SEED_ROOM_TYPES, SEED_UNITS } from '../../data/seedData';
import type { Guest, Reservation, RoomType, Unit } from '../../types/schedule';

const sampleRoomType: RoomType = {
  id: 'type-2',
  name: 'Pokój 2-osobowy',
  category: '2-osobowy',
  capacity: 2,
  pricePerNight: 280,
  areaSqm: 20,
  shortDescription: '',
  description: '',
  beds: [{ type: 'double', count: 1 }],
  amenities: ['wifi'],
};

const sampleUnits: Unit[] = [
  { id: 'unit-101', roomTypeId: 'type-2', label: '101', floor: 'Parter', active: true },
];

const existingReservations: Reservation[] = [
  {
    id: 'res-1',
    roomTypeId: 'type-2',
    unitId: 'unit-101',
    unitLocked: true,
    source: 'direct',
    guestName: 'Anna Kowalska',
    guestPhone: '500 100 200',
    guestsCount: 2,
    checkIn: '2026-07-05',
    checkOut: '2026-07-10',
    status: 'confirmed',
    notes: '',
    createdAt: '2026-07-01T10:00:00Z',
  },
  {
    id: 'res-2',
    roomTypeId: 'type-3',
    unitId: 'unit-103',
    unitLocked: false,
    source: 'booking_com',
    guestName: 'Jan Nowak',
    guestPhone: '500 300 400',
    guestsCount: 2,
    checkIn: '2026-07-06',
    checkOut: '2026-07-09',
    status: 'deposit',
    notes: '',
    createdAt: '2026-07-01T10:00:00Z',
  },
];

describe('dateUtils', () => {
  it('oblicza poprawnie różnicę dni i dodawanie dni przez granice miesięcy i lat', () => {
    expect(diffDays('2026-07-01', '2026-07-05')).toBe(4);
    expect(diffDays('2026-12-30', '2027-01-03')).toBe(4);
    expect(addDays('2026-12-30', 4)).toBe('2027-01-03');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('grupuje zakres dat według miesięcy', () => {
    const dates = getDateRange('2026-12-30', 5);
    const spans = groupDatesByMonth(dates);
    expect(spans).toEqual([
      { key: '2026-12', label: 'Grudzień 2026', days: 2 },
      { key: '2027-01', label: 'Styczeń 2027', days: 3 },
    ]);
  });

  it('nawiguje między miesiącami i latami (w tym lata przestępne)', () => {
    expect(addMonthsToFirstOfMonth('2026-12-16', 1)).toBe('2027-01-01');
    expect(addMonthsToFirstOfMonth('2027-01-01', -1)).toBe('2026-12-01');
    expect(getFirstOfMonthIso(2028, 1)).toBe('2028-02-01');
    expect(getDaysInMonth(2028, 1)).toBe(29);
    expect(getDaysInMonth(2027, 1)).toBe(28);
  });
});

describe('collision detection', () => {
  it('zezwala na wymeldowanie i zameldowanie tego samego dnia (zmiana turnusu)', () => {
    expect(rangesOverlap('2026-07-10', '2026-07-14', '2026-07-05', '2026-07-10')).toBe(false);
    expect(rangesOverlap('2026-07-01', '2026-07-05', '2026-07-05', '2026-07-10')).toBe(false);
  });

  it('wykrywa częściowe i pełne nakładanie się terminów na tej samej jednostce', () => {
    const partial = findUnitConflict(
      'unit-101',
      '2026-07-08',
      '2026-07-12',
      existingReservations,
    );
    expect(partial?.id).toBe('res-1');

    const enclosed = findUnitConflict(
      'unit-101',
      '2026-07-06',
      '2026-07-08',
      existingReservations,
    );
    expect(enclosed?.id).toBe('res-1');
  });

  it('ignoruje rezerwacje w innych pokojach oraz własne ID przy edycji', () => {
    const otherRoom = findUnitConflict(
      'unit-999',
      '2026-07-06',
      '2026-07-09',
      existingReservations,
    );
    expect(otherRoom).toBeNull();

    const selfEdit = findUnitConflict(
      'unit-101',
      '2026-07-05',
      '2026-07-11',
      existingReservations,
      'res-1',
    );
    expect(selfEdit).toBeNull();
  });

  it('zwraca czytelny błąd walidacji przy braku miejsc oraz ostrzeżenie przy przekroczeniu pojemności', () => {
    const conflictResult = validateReservationInput(
      {
        roomTypeId: 'type-2',
        unitId: null,
        unitLocked: false,
        source: 'direct',
        guestName: 'Marek Zieliński',
        guestPhone: '',
        guestsCount: 2,
        checkIn: '2026-07-09',
        checkOut: '2026-07-12',
        status: 'pending',
        notes: '',
      },
      sampleRoomType,
      sampleUnits,
      existingReservations,
    );
    expect(conflictResult.valid).toBe(false);
    expect(conflictResult.error).toContain('Brak wolnych pokoi');

    const overCapacity = validateReservationInput(
      {
        roomTypeId: 'type-2',
        unitId: null,
        unitLocked: false,
        source: 'direct',
        guestName: 'Marek Zieliński',
        guestPhone: '',
        guestsCount: 3,
        checkIn: '2026-07-10',
        checkOut: '2026-07-12',
        status: 'confirmed',
        notes: '',
      },
      sampleRoomType,
      sampleUnits,
      existingReservations,
    );
    expect(overCapacity.valid).toBe(true);
    expect(overCapacity.warning).toContain('pojemność');
  });

  it('blokuje zmianę terminu pobytu, który już się rozpoczął', () => {
    expect(isStayStarted(existingReservations[0], '2026-07-04')).toBe(false);
    expect(isStayStarted(existingReservations[0], '2026-07-05')).toBe(true);
    expect(
      isStayStarted({ checkIn: '2026-07-20', status: 'checked_in' }, '2026-07-01'),
    ).toBe(true);

    const dateChangeBlocked = validateReservationInput(
      {
        roomTypeId: 'type-2',
        unitId: 'unit-101',
        unitLocked: true,
        source: 'direct',
        guestName: 'Anna Kowalska',
        guestPhone: '500 100 200',
        guestsCount: 2,
        checkIn: '2026-07-06',
        checkOut: '2026-07-11',
        status: 'confirmed',
        notes: '',
      },
      sampleRoomType,
      sampleUnits,
      existingReservations,
      'res-1',
      '2026-07-06',
    );
    expect(dateChangeBlocked.valid).toBe(false);
    expect(dateChangeBlocked.error).toContain('rozpoczął');
  });
});

describe('calculateBarGeometry (układ pełnodniowy)', () => {
  const DAY_WIDTH = 50;

  it('pozycjonuje paski na pełnych kolumnach dni [checkIn, checkOut)', () => {
    // rangeStart = 2026-07-01, checkIn = 2026-07-02 (index 1 -> 50px), checkOut = 2026-07-05 (index 4 -> 200px)
    const bar = calculateBarGeometry('2026-07-02', '2026-07-05', '2026-07-01', 14, DAY_WIDTH);
    expect(bar.visible).toBe(true);
    expect(bar.left).toBe(52); // 50 + 2px gap
    expect(bar.width).toBe(146); // 150 - 4px gap
    expect(bar.clippedLeft).toBe(false);
    expect(bar.clippedRight).toBe(false);
    expect(bar.nights).toBe(3);
  });

  it('rozdziela paski przy zmianie turnusu tego samego dnia bez nakładania', () => {
    const first = calculateBarGeometry('2026-07-02', '2026-07-05', '2026-07-01', 14, DAY_WIDTH);
    const second = calculateBarGeometry('2026-07-05', '2026-07-08', '2026-07-01', 14, DAY_WIDTH);
    // Koniec pierwszego paska: 52 + 146 = 198, początek drugiego: 200 + 2 = 202 -> 4px przerwy!
    expect(first.left + first.width).toBeLessThan(second.left);
  });

  it('przycina paski wykraczające poza lewą i prawą krawędź zakresu', () => {
    const leftClipped = calculateBarGeometry('2026-06-28', '2026-07-03', '2026-07-01', 14, DAY_WIDTH);
    expect(leftClipped.visible).toBe(true);
    expect(leftClipped.left).toBe(0);
    expect(leftClipped.clippedLeft).toBe(true);
    expect(leftClipped.clippedRight).toBe(false);

    const rightClipped = calculateBarGeometry('2026-07-12', '2026-07-20', '2026-07-01', 14, DAY_WIDTH);
    expect(rightClipped.visible).toBe(true);
    expect(rightClipped.clippedLeft).toBe(false);
    expect(rightClipped.clippedRight).toBe(true);
    expect(rightClipped.left + rightClipped.width).toBe(14 * DAY_WIDTH);
  });

  it('ukrywa rezerwacje całkowicie poza widocznym zakresem', () => {
    const outside = calculateBarGeometry('2026-08-01', '2026-08-05', '2026-07-01', 14, DAY_WIDTH);
    expect(outside.visible).toBe(false);
  });
});

describe('groupRoomTypes', () => {
  it('grupuje typy na 3 podgrupy: 2+1, 3 osobne łóżka i Apartamenty', () => {
    const groups = groupRoomTypes(SEED_ROOM_TYPES);
    expect(groups.map((g) => ({ label: g.label, count: g.roomTypes.length }))).toEqual([
      { label: 'Pokój dwuosobowy', count: 1 },
      { label: 'Pokój Trzyosobowy', count: 1 },
      { label: 'Apartamenty', count: 1 },
    ]);
  });

  it('zawiera wszystkie 16 jednostek (pokoje 1-6, 7-12 i apartamenty 1-4)', () => {
    expect(SEED_UNITS).toHaveLength(16);
    expect(
      SEED_UNITS.filter((u) => u.roomTypeId === 'type-double').map((u) => u.label),
    ).toEqual(['1', '2', '3', '4', '5', '6']);
    expect(
      SEED_UNITS.filter((u) => u.roomTypeId === 'type-triple-basic').map((u) => u.label),
    ).toEqual(['7', '8', '9', '10', '11', '12']);
    expect(
      SEED_UNITS.filter((u) => u.roomTypeId === 'type-family-1br').map((u) => u.label),
    ).toEqual(['1', '2', '3', '4']);
  });
});

describe('guestSearch', () => {
  const sampleGuests: Guest[] = [
    {
      id: 'g-1',
      firstName: 'Krzysztof',
      lastName: 'Wójcik',
      name: 'Krzysztof Wójcik',
      phone: '+48 660 801 234',
      email: 'k.wojcik@poczta.pl',
      notes: '',
      createdAt: '2026-01-01',
    },
    {
      id: 'g-2',
      firstName: 'Joanna',
      lastName: 'Szymańska',
      name: 'Joanna Szymańska',
      phone: '+48 515 900 311',
      email: 'joanna@szymanska.com',
      notes: '',
      createdAt: '2026-01-01',
    },
    {
      id: 'g-3',
      firstName: 'Paweł',
      lastName: 'Kozłowski',
      name: 'Paweł Kozłowski',
      phone: '+48 603 449 870',
      email: '',
      notes: '',
      createdAt: '2026-01-01',
    },
  ];

  it('rozbija pełną nazwę na imię i nazwisko', () => {
    expect(splitFullName('Robert Nowak')).toEqual({ firstName: 'Robert', lastName: 'Nowak' });
    expect(splitFullName('Anna Maria Kowalska')).toEqual({
      firstName: 'Anna Maria',
      lastName: 'Kowalska',
    });
    expect(splitFullName('Robert')).toEqual({ firstName: 'Robert', lastName: '' });
  });

  it('dopasowuje po imieniu/nazwisku bez polskich znaków i wielkości liter', () => {
    expect(filterGuests(sampleGuests, 'wojc').map((g) => g.id)).toEqual(['g-1']);
    expect(filterGuests(sampleGuests, 'szymanska').map((g) => g.id)).toEqual(['g-2']);
    expect(filterGuests(sampleGuests, 'pawel kozlowski').map((g) => g.id)).toEqual(['g-3']);
  });

  it('dopasowuje po adresie e-mail oraz po fragmencie cyfr numeru telefonu', () => {
    expect(filterGuests(sampleGuests, 'szymanska.com').map((g) => g.id)).toEqual(['g-2']);
    expect(filterGuests(sampleGuests, '660801').map((g) => g.id)).toEqual(['g-1']);
    expect(filterGuests(sampleGuests, '515 900').map((g) => g.id)).toEqual(['g-2']);
  });

  it('wykrywa dokładne dopasowanie nazwy niezależnie od diakrytyków', () => {
    expect(hasExactGuestMatch(sampleGuests, 'krzysztof wojcik')).toBe(true);
    expect(hasExactGuestMatch(sampleGuests, 'Krzysztof Wój')).toBe(false);
  });

  it('tworzy zdeduplikowaną listę klientów z istniejących rezerwacji', () => {
    const derived = deriveGuestsFromReservations([
      ...existingReservations,
      { ...existingReservations[0], id: 'res-dup', guestName: 'anna kowalska' },
    ]);
    expect(derived).toHaveLength(2);
    expect(derived.map((g) => g.name)).toEqual(['Anna Kowalska', 'Jan Nowak']);
  });
});

describe('slotSuggestion (podgląd i przeciąganie zakresu dni)', () => {
  const room101Reservations: Reservation[] = [
    {
      ...existingReservations[0],
      id: 'r-a',
      checkIn: '2026-07-05',
      checkOut: '2026-07-10',
    },
    {
      ...existingReservations[0],
      id: 'r-b',
      checkIn: '2026-07-12',
      checkOut: '2026-07-16',
    },
  ];

  it('traktuje dzień wymeldowania jako dostępny, a środek pobytu jako zajęty', () => {
    expect(isDateAvailableForCheckIn('2026-07-10', room101Reservations)).toBe(true);
    expect(isDateAvailableForCheckIn('2026-07-07', room101Reservations)).toBe(false);
  });

  it('sugeruje domyślnie 3 noce, ale skraca się automatycznie przed kolejną rezerwacją', () => {
    // Luka 2-dniowa: 2026-07-10 -> 2026-07-12
    expect(suggestStayRange('2026-07-10', room101Reservations, 3)).toEqual({
      checkIn: '2026-07-10',
      checkOut: '2026-07-12',
      nights: 2,
    });

    // Wolna przestrzeń po 2026-07-16 -> pełne 3 noce
    expect(suggestStayRange('2026-07-16', room101Reservations, 3)).toEqual({
      checkIn: '2026-07-16',
      checkOut: '2026-07-19',
      nights: 3,
    });

    // Dzień zajęty -> brak sugestii
    expect(suggestStayRange('2026-07-06', room101Reservations, 3)).toBeNull();
  });

  it('zatrzymuje przeciąganie w prawo i w lewo na granicy sąsiedniej rezerwacji', () => {
    // Przeciąganie w prawo przez następną rezerwację (10 -> 15 zostaje przycięte do 12)
    expect(resolveDragRange('2026-07-10', '2026-07-15', room101Reservations)).toEqual({
      checkIn: '2026-07-10',
      checkOut: '2026-07-12',
      nights: 2,
    });

    // Przeciąganie w lewo przez poprzednią rezerwację (18 -> 14 zostaje przycięte do 16, włącznie z 18 -> wyjazd 19)
    expect(resolveDragRange('2026-07-18', '2026-07-14', room101Reservations)).toEqual({
      checkIn: '2026-07-16',
      checkOut: '2026-07-19',
      nights: 3,
    });
  });
});

describe('calculateMonthlyOccupancy', () => {
  it('zwraca 0% dla pokoju bez rezerwacji w danym miesiącu', () => {
    expect(calculateMonthlyOccupancy([], 1, 2026, 11)).toEqual({
      bookedNights: 0,
      daysInMonth: 31,
      totalCapacityNights: 31,
      percent: 0,
    });
  });

  it('przycina rezerwację przechodzącą przez przełom miesięcy do odpowiednich miesięcy', () => {
    const crossMonth: Reservation[] = [
      {
        ...existingReservations[0],
        id: 'r-cross',
        checkIn: '2026-12-29',
        checkOut: '2027-01-03',
      },
    ];
    expect(calculateMonthlyOccupancy(crossMonth, 1, 2026, 11)).toEqual({
      bookedNights: 3,
      daysInMonth: 31,
      totalCapacityNights: 31,
      percent: 10,
    });
    expect(calculateMonthlyOccupancy(crossMonth, 1, 2027, 0)).toEqual({
      bookedNights: 2,
      daysInMonth: 31,
      totalCapacityNights: 31,
      percent: 6,
    });
  });

  it('oblicza 100% dla pełnego miesiąca przestępnego (luty 2028)', () => {
    const fullFeb: Reservation[] = [
      {
        ...existingReservations[0],
        id: 'r-feb',
        checkIn: '2028-02-01',
        checkOut: '2028-03-01',
      },
    ];
    expect(calculateMonthlyOccupancy(fullFeb, 1, 2028, 1)).toEqual({
      bookedNights: 29,
      daysInMonth: 29,
      totalCapacityNights: 29,
      percent: 100,
    });
  });

  it('pomniejsza dostępną pojemność o zablokowane dni w miesiącu', () => {
    const blocks = [
      { id: 'b-1', unitId: 'room-101', roomTypeId: 'type-2', date: '2026-12-02', blockType: 'checkin_closed' as const },
      { id: 'b-2', unitId: 'room-101', roomTypeId: 'type-2', date: '2026-12-03', blockType: 'checkin_closed' as const },
      { id: 'b-3', unitId: 'room-101', roomTypeId: 'type-2', date: '2026-12-04', blockType: 'checkin_closed' as const },
      { id: 'b-4', unitId: 'room-101', roomTypeId: 'type-2', date: '2026-12-05', blockType: 'checkin_closed' as const },
      { id: 'b-5', unitId: 'room-101', roomTypeId: 'type-2', date: '2026-12-06', blockType: 'checkin_closed' as const },
    ];
    expect(calculateMonthlyOccupancy([], 1, 2026, 11, blocks)).toEqual({
      bookedNights: 0,
      daysInMonth: 31,
      totalCapacityNights: 26,
      percent: 0,
    });

    const partialStay: Reservation[] = [
      {
        ...existingReservations[0],
        id: 'r-dec',
        unitId: 'room-101',
        checkIn: '2026-12-10',
        checkOut: '2026-12-23',
      },
    ];
    expect(calculateMonthlyOccupancy(partialStay, 1, 2026, 11, blocks)).toEqual({
      bookedNights: 13,
      daysInMonth: 31,
      totalCapacityNights: 26,
      percent: 50,
    });
    expect(countBlockedNightsInMonth(blocks, 2026, 11, partialStay)).toBe(5);
  });

  it('nie odejmuje podwójnie zablokowanego dnia pokrytego rezerwacją w tym samym pokoju', () => {
    const blocks = [
      { id: 'b-1', unitId: 'room-101', roomTypeId: 'type-2', date: '2026-12-10', blockType: 'closed' as const },
      { id: 'b-2', unitId: 'room-101', roomTypeId: 'type-2', date: '2026-12-11', blockType: 'closed' as const },
    ];
    const stay: Reservation[] = [
      {
        ...existingReservations[0],
        id: 'r-overlap',
        unitId: 'room-101',
        checkIn: '2026-12-10',
        checkOut: '2026-12-11',
      },
    ];
    expect(calculateMonthlyOccupancy(stay, 1, 2026, 11, blocks)).toEqual({
      bookedNights: 1,
      daysInMonth: 31,
      totalCapacityNights: 30,
      percent: 3,
    });
  });

  it('nie pomniejsza dostępnej pojemności o regułę samego źródła (blockType: null)', () => {
    const blocks = [
      {
        id: 'b-src',
        unitId: 'room-101',
        roomTypeId: 'type-2',
        date: '2026-12-10',
        blockType: null,
        allowedSource: 'booking_com' as const,
      },
    ];
    expect(countBlockedNightsInMonth(blocks, 2026, 11, [])).toBe(0);
    expect(calculateMonthlyOccupancy([], 1, 2026, 11, blocks).totalCapacityNights).toBe(31);
  });

  it('walidacja rezerwacji blokuje przypięcie pokoju przy niezgodnym allowedSource', () => {
    const blocks = [
      {
        id: 'b-src',
        unitId: 'unit-101',
        roomTypeId: 'type-2',
        date: '2026-12-10',
        blockType: null,
        allowedSource: 'booking_com' as const,
      },
    ];
    const baseInput = {
      roomTypeId: 'type-2',
      unitId: 'unit-101',
      unitLocked: true,
      source: 'website' as const,
      guestName: 'Jan Kowalski',
      guestPhone: '500600700',
      guestsCount: 2,
      checkIn: '2026-12-10',
      checkOut: '2026-12-12',
      status: 'confirmed' as const,
      notes: '',
    };

    const invalid = validateReservationInput(
      baseInput,
      sampleRoomType,
      [...sampleUnits, { id: 'unit-102', roomTypeId: 'type-2', label: '102', floor: 'Parter', active: true }],
      [],
      undefined,
      '2026-12-01',
      blocks,
    );
    expect(invalid.valid).toBe(false);
    expect(invalid.error).toContain('Booking.com');

    const valid = validateReservationInput(
      { ...baseInput, source: 'booking_com' },
      sampleRoomType,
      sampleUnits,
      [],
      undefined,
      '2026-12-01',
      blocks,
    );
    expect(valid.valid).toBe(true);
  });
});

describe('barDrag (przenoszenie i rozciąganie kafelków)', () => {
  const dragUnits: Unit[] = [
    { id: 'unit-101', roomTypeId: 'type-2', label: '101', floor: 'Parter', active: true },
    { id: 'unit-103', roomTypeId: 'type-3', label: '103', floor: 'Parter', active: true },
  ];

  it('przesuwa rezerwację w czasie oraz do innego typu bez kolizji', () => {
    const moved = computeBarInteraction({
      mode: 'move',
      original: existingReservations[0],
      deltaDays: 5,
      targetRoomTypeId: 'type-3',
      targetUnitId: 'unit-103',
      allReservations: existingReservations,
      units: dragUnits,
      referenceDateIso: '2026-07-01',
    });
    expect(moved).toEqual({
      roomTypeId: 'type-3',
      unitId: 'unit-103',
      unitLocked: true,
      checkIn: '2026-07-10',
      checkOut: '2026-07-15',
      nights: 5,
      hasChanged: true,
      blocked: false,
      conflict: null,
    });
  });

  it('blokuje przeniesienie do pełnego typu', () => {
    const collided = computeBarInteraction({
      mode: 'move',
      original: existingReservations[0],
      deltaDays: 0,
      targetRoomTypeId: 'type-3',
      targetUnitId: 'unit-103',
      allReservations: existingReservations,
      units: dragUnits,
      referenceDateIso: '2026-07-01',
    });
    expect(collided.blocked).toBe(true);
  });

  it('rozciąga i skraca lewą i prawą krawędź z zachowaniem minimum 1 nocy', () => {
    const extendedEnd = computeBarInteraction({
      mode: 'resize-end',
      original: existingReservations[0],
      deltaDays: 3,
      targetRoomTypeId: 'type-2',
      targetUnitId: 'unit-101',
      allReservations: existingReservations,
      units: dragUnits,
      referenceDateIso: '2026-07-01',
    });
    expect(extendedEnd.checkIn).toBe('2026-07-05');
    expect(extendedEnd.checkOut).toBe('2026-07-13');
    expect(extendedEnd.nights).toBe(8);

    const clampedStart = computeBarInteraction({
      mode: 'resize-start',
      original: existingReservations[0],
      deltaDays: 20,
      targetRoomTypeId: 'type-2',
      targetUnitId: 'unit-101',
      allReservations: existingReservations,
      units: dragUnits,
      referenceDateIso: '2026-07-01',
    });
    expect(clampedStart.checkIn).toBe('2026-07-09');
    expect(clampedStart.checkOut).toBe('2026-07-10');
    expect(clampedStart.nights).toBe(1);
  });

  it('blokuje zmianę dat dla rozpoczętego pobytu, ale pozwala zmienić pokój', () => {
    const resized = computeBarInteraction({
      mode: 'resize-end',
      original: existingReservations[0],
      deltaDays: 3,
      targetRoomTypeId: 'type-2',
      targetUnitId: 'unit-101',
      allReservations: existingReservations,
      units: dragUnits,
      referenceDateIso: '2026-07-06',
    });
    expect(resized.hasChanged).toBe(false);
    expect(resized.checkOut).toBe('2026-07-10');

    const movedWithUnitChange = computeBarInteraction({
      mode: 'move',
      original: existingReservations[0],
      deltaDays: 4,
      targetRoomTypeId: 'type-2',
      targetUnitId: 'unit-102',
      allReservations: existingReservations,
      units: [
        ...dragUnits,
        { id: 'unit-102', roomTypeId: 'type-2', label: '102', floor: 'Parter', active: true },
      ],
      referenceDateIso: '2026-07-06',
    });
    expect(movedWithUnitChange.unitId).toBe('unit-102');
    expect(movedWithUnitChange.checkIn).toBe('2026-07-05');
    expect(movedWithUnitChange.checkOut).toBe('2026-07-10');
  });
});

describe('guestStats (profil klienta)', () => {
  it('filtruje i sortuje rezerwacje klienta oraz wylicza łączne statystyki', () => {
    const guest: Guest = {
      id: 'g-anna',
      firstName: 'Anna',
      lastName: 'Kowalska',
      name: 'Anna Kowalska',
      phone: '500 100 200',
      email: '',
      notes: '',
      createdAt: '2026-01-01',
    };

    const allRes: Reservation[] = [
      existingReservations[0], // room-101, Anna Kowalska, 07-05 -> 07-10 (5 nocy * 280 = 1400)
      {
        ...existingReservations[0],
        id: 'res-anna-2',
        guestId: 'g-anna',
        checkIn: '2026-08-10',
        checkOut: '2026-08-12', // 2 noce * 280 = 560
      },
      existingReservations[1], // Jan Nowak (inny klient)
    ];

    const matched = getGuestReservations(guest, allRes);
    expect(matched.map((r) => r.id)).toEqual(['res-anna-2', 'res-1']);

    const stats = calculateGuestProfileStats(matched, [sampleRoomType]);
    expect(stats).toEqual({
      staysCount: 2,
      totalNights: 7,
      totalSpent: 1960,
      lastCheckIn: '2026-08-10',
    });
  });

  it('dzieli rezerwacje klienta na aktywne (trwające i przyszłe) oraz historyczne (zakończone)', () => {
    const sample: Reservation[] = [
      { ...existingReservations[0], id: 'past-old', checkIn: '2026-10-01', checkOut: '2026-10-05' },
      { ...existingReservations[0], id: 'past-recent', checkIn: '2026-11-10', checkOut: '2026-11-14' },
      { ...existingReservations[0], id: 'ongoing', checkIn: '2026-12-15', checkOut: '2026-12-19' },
      { ...existingReservations[0], id: 'future-far', checkIn: '2026-12-27', checkOut: '2026-12-30' },
      { ...existingReservations[0], id: 'future-near', checkIn: '2026-12-20', checkOut: '2026-12-23' },
    ];
    const split = splitGuestReservations(sample, '2026-12-17');
    expect(split.active.map((r) => r.id)).toEqual(['ongoing', 'future-near', 'future-far']);
    expect(split.history.map((r) => r.id)).toEqual(['past-recent', 'past-old']);
  });
});

describe('finance (rozliczenia i faktury VAT)', () => {
  it('wylicza netto i VAT 8% z kwoty brutto', () => {
    expect(calculateVatBreakdown(1080, 8)).toEqual({
      netAmount: 1000,
      vatAmount: 80,
      grossAmount: 1080,
    });
    expect(calculateVatBreakdown(500, 0)).toEqual({
      netAmount: 500,
      vatAmount: 0,
      grossAmount: 500,
    });
  });

  it('generuje kolejny numer faktury FV/RRRR/MM/NNN dla danego miesiąca', () => {
    const withExistingInvoice: Reservation[] = [
      {
        ...existingReservations[0],
        finance: {
          paymentStatus: 'paid',
          paidAmount: 1400,
          paymentMethod: 'transfer',
          paidAt: '2026-12-17',
          invoice: {
            number: 'FV/2026/12/002',
            issuedAt: '2026-12-17',
            buyerName: 'Anna Kowalska',
            buyerNip: '',
            buyerAddress: '',
            vatRate: 8,
            netAmount: 1296.3,
            vatAmount: 103.7,
            grossAmount: 1400,
          },
        },
      },
    ];
    expect(generateNextInvoiceNumber(withExistingInvoice, '2026-12-17')).toBe('FV/2026/12/003');
    expect(generateNextInvoiceNumber(withExistingInvoice, '2027-01-05')).toBe('FV/2027/01/001');
  });

  it('wylicza domyślny stan płatności ze statusu rezerwacji (zaliczka = 30%)', () => {
    const fin = resolveReservationFinance(existingReservations[1], 1000); // status: 'deposit'
    expect(fin.paymentStatus).toBe('partial');
    expect(fin.paidAmount).toBe(300);
    expect(fin.paymentMethod).toBe('transfer');
  });

  it('synchronizuje status rezerwacji ze statusem płatności i blokuje niespójne przejścia', () => {
    expect(syncReservationStatusWithPayment('pending', 'paid')).toBe('confirmed');
    expect(syncReservationStatusWithPayment('pending', 'partial')).toBe('deposit');
    expect(syncReservationStatusWithPayment('confirmed', 'unpaid')).toBe('pending');
    expect(syncReservationStatusWithPayment('checked_in', 'unpaid')).toBe('checked_in');
    expect(syncReservationStatusWithPayment('checked_in', 'paid')).toBe('checked_in');

    expect(getDisabledReservationStatuses('unpaid')).toEqual({
      confirmed: 'Wymaga pełnej opłaty w Finansach',
      deposit: 'Wymaga wpłaty zaliczki w Finansach',
    });
    expect(getDisabledReservationStatuses('partial')).toEqual({
      confirmed: 'Wymaga pełnej opłaty w Finansach',
    });
    expect(getDisabledReservationStatuses('paid')).toEqual({});
  });
});

describe('pricing (cennik per dzień)', () => {
  it('zwraca cenę bazową lub nadpisaną stawkę dzienną i sumuje koszt pobytu', () => {
    const dailyRates = {
      'type-2': {
        '2026-12-30': 340,
        '2026-12-31': 420,
      },
    };

    // sampleRoomType ma cenę bazową 280 zł
    expect(getNightPrice(sampleRoomType, '2026-12-29', dailyRates)).toEqual({
      price: 280,
      isOverride: false,
      diffFromBase: 0,
    });
    expect(getNightPrice(sampleRoomType, '2026-12-31', dailyRates)).toEqual({
      price: 420,
      isOverride: true,
      diffFromBase: 140,
    });

    // Pobyt 29.12 -> 02.01 (4 noce: 29=280, 30=340, 31=420, 01=280 -> 1320 zł)
    expect(calculateStayPrice(sampleRoomType, '2026-12-29', '2027-01-02', dailyRates)).toEqual({
      total: 1320,
      nights: 4,
      hasCustomRates: true,
    });
  });
});
