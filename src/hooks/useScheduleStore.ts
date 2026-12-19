import { useCallback, useEffect, useState } from 'react';
import {
  createSeedDailyRates,
  createSeedReservations,
  SEED_ROOM_TYPES,
  SEED_UNITS,
} from '../data/seedData';
import {
  ROOM_AMENITY_LABELS,
  type BuiltInRoomAmenity,
  type CustomAmenity,
  type DailyRatesMap,
  type Guest,
  type GuestInput,
  type Reservation,
  type ReservationFinance,
  type ReservationInput,
  type RoomType,
  type RoomTypeInput,
  type Unit,
  type UnitInput,
} from '../types/schedule';
import { addDays, diffDays } from '../utils/dateUtils';
import {
  deriveGuestsFromReservations,
  normalizeSearchText,
  normalizeStoredGuest,
} from '../utils/guestSearch';
import {
  migrateV1ToV2,
  type LegacyReservation,
  type LegacyRoom,
} from '../utils/migration';
import { reflowReservations } from '../utils/unitAssignment';

const LEGACY_ROOMS_KEY = 'jasminowy_schedule_rooms_v1';
const LEGACY_RESERVATIONS_KEY = 'jasminowy_schedule_reservations_v1';
const LEGACY_DAILY_RATES_KEY = 'jasminowy_schedule_daily_rates_v1';

const ROOM_TYPES_STORAGE_KEY = 'jasminowy_schedule_room_types_v2';
const UNITS_STORAGE_KEY = 'jasminowy_schedule_units_v2';
const RESERVATIONS_STORAGE_KEY = 'jasminowy_schedule_reservations_v2';
const DAILY_RATES_STORAGE_KEY = 'jasminowy_schedule_daily_rates_v2';
const GUESTS_STORAGE_KEY = 'jasminowy_schedule_guests_v1';
const CUSTOM_AMENITIES_STORAGE_KEY = 'jasminowy_schedule_custom_amenities_v1';
const SEED_VERSION_STORAGE_KEY = 'jasminowy_schedule_seed_version_v1';
const CURRENT_SEED_VERSION = '2026-12-rooms-16';

interface InitialV2State {
  roomTypes: RoomType[];
  units: Unit[];
  reservations: Reservation[];
  dailyRates: DailyRatesMap;
}

function loadInitialV2State(): InitialV2State {
  try {
    const seedVersion = window.localStorage.getItem(SEED_VERSION_STORAGE_KEY);
    const rawTypes = window.localStorage.getItem(ROOM_TYPES_STORAGE_KEY);
    const rawUnits = window.localStorage.getItem(UNITS_STORAGE_KEY);
    const rawRes = window.localStorage.getItem(RESERVATIONS_STORAGE_KEY);
    const rawRates = window.localStorage.getItem(DAILY_RATES_STORAGE_KEY);

    if (seedVersion === CURRENT_SEED_VERSION && rawTypes && rawUnits && rawRes) {
      const roomTypes = JSON.parse(rawTypes) as RoomType[];
      const units = JSON.parse(rawUnits) as Unit[];
      const reservations = JSON.parse(rawRes) as Reservation[];
      const dailyRates = rawRates ? (JSON.parse(rawRates) as DailyRatesMap) : {};
      if (Array.isArray(roomTypes) && roomTypes.length > 0 && Array.isArray(units)) {
        return { roomTypes, units, reservations, dailyRates };
      }
    }

    if (seedVersion !== CURRENT_SEED_VERSION) {
      window.localStorage.setItem(SEED_VERSION_STORAGE_KEY, CURRENT_SEED_VERSION);
    }

    // Próba migracji z v1, jeśli istnieje w localStorage
    const legacyRoomsRaw = window.localStorage.getItem(LEGACY_ROOMS_KEY);
    if (legacyRoomsRaw) {
      const legacyRooms = JSON.parse(legacyRoomsRaw) as LegacyRoom[];
      if (Array.isArray(legacyRooms) && legacyRooms.length > 0) {
        const legacyResRaw = window.localStorage.getItem(LEGACY_RESERVATIONS_KEY);
        const legacyRatesRaw = window.localStorage.getItem(LEGACY_DAILY_RATES_KEY);
        const legacyRes = legacyResRaw ? (JSON.parse(legacyResRaw) as LegacyReservation[]) : [];
        const legacyRates = legacyRatesRaw ? (JSON.parse(legacyRatesRaw) as DailyRatesMap) : {};
        const migrated = migrateV1ToV2(legacyRooms, legacyRes, legacyRates);
        const reflowed = reflowReservations(migrated.reservations, migrated.units);
        return {
          roomTypes: migrated.roomTypes,
          units: migrated.units,
          reservations: reflowed.reservations,
          dailyRates: migrated.dailyRates,
        };
      }
    }
  } catch {
    // Fallback na dane startowe
  }

  return {
    roomTypes: SEED_ROOM_TYPES,
    units: SEED_UNITS,
    reservations: createSeedReservations(),
    dailyRates: createSeedDailyRates(),
  };
}

function loadCustomAmenitiesFromStorage(): CustomAmenity[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_AMENITIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item): item is CustomAmenity =>
          item && typeof item.id === 'string' && typeof item.label === 'string',
      );
    }
  } catch {
    // Ignoruj błędy
  }
  return [];
}

function loadGuestsFromStorage(initialReservations: Reservation[]): Guest[] {
  try {
    const raw = window.localStorage.getItem(GUESTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => normalizeStoredGuest(item));
      }
    }
    const derived = deriveGuestsFromReservations(initialReservations);
    window.localStorage.setItem(GUESTS_STORAGE_KEY, JSON.stringify(derived));
    return derived;
  } catch {
    return deriveGuestsFromReservations(initialReservations);
  }
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export interface ScheduleStore {
  roomTypes: RoomType[];
  units: Unit[];
  reservations: Reservation[];
  guests: Guest[];
  dailyRates: DailyRatesMap;
  customAmenities: CustomAmenity[];
  addRoomType: (input: RoomTypeInput) => RoomType;
  updateRoomType: (id: string, input: RoomTypeInput) => void;
  deleteRoomType: (id: string) => void;
  addUnit: (input: UnitInput) => Unit;
  updateUnit: (id: string, patch: Partial<Omit<Unit, 'id' | 'roomTypeId'>>) => void;
  deleteUnit: (id: string) => void;
  addCustomAmenity: (label: string) => { id: string; label: string };
  deleteCustomAmenity: (id: string) => void;
  setDailyRateRange: (
    roomTypeId: string,
    startIso: string,
    endIsoInclusive: string,
    price: number | null,
  ) => void;
  addGuest: (input: GuestInput) => Guest;
  updateGuest: (id: string, input: GuestInput) => void;
  deleteGuest: (id: string) => void;
  addReservation: (input: ReservationInput) => Reservation;
  updateReservation: (id: string, input: ReservationInput) => void;
  updateReservationFinance: (id: string, finance: ReservationFinance) => void;
  deleteReservation: (id: string) => void;
  reflowAll: () => void;
  resetDemoData: () => void;
}

export function useScheduleStore(): ScheduleStore {
  const [initial] = useState<InitialV2State>(loadInitialV2State);
  const [roomTypes, setRoomTypes] = useState<RoomType[]>(initial.roomTypes);
  const [units, setUnits] = useState<Unit[]>(initial.units);
  const [reservations, setReservations] = useState<Reservation[]>(initial.reservations);
  const [guests, setGuests] = useState<Guest[]>(() =>
    loadGuestsFromStorage(initial.reservations),
  );
  const [dailyRates, setDailyRates] = useState<DailyRatesMap>(initial.dailyRates);
  const [customAmenities, setCustomAmenities] = useState<CustomAmenity[]>(
    loadCustomAmenitiesFromStorage,
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(
        CUSTOM_AMENITIES_STORAGE_KEY,
        JSON.stringify(customAmenities),
      );
    } catch {
      // Ignoruj
    }
  }, [customAmenities]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ROOM_TYPES_STORAGE_KEY, JSON.stringify(roomTypes));
    } catch {
      // Ignoruj
    }
  }, [roomTypes]);

  useEffect(() => {
    try {
      window.localStorage.setItem(UNITS_STORAGE_KEY, JSON.stringify(units));
    } catch {
      // Ignoruj
    }
  }, [units]);

  useEffect(() => {
    try {
      window.localStorage.setItem(DAILY_RATES_STORAGE_KEY, JSON.stringify(dailyRates));
    } catch {
      // Ignoruj
    }
  }, [dailyRates]);

  useEffect(() => {
    try {
      window.localStorage.setItem(RESERVATIONS_STORAGE_KEY, JSON.stringify(reservations));
    } catch {
      // Ignoruj
    }
  }, [reservations]);

  useEffect(() => {
    try {
      window.localStorage.setItem(GUESTS_STORAGE_KEY, JSON.stringify(guests));
    } catch {
      // Ignoruj
    }
  }, [guests]);

  const addRoomType = useCallback((input: RoomTypeInput): RoomType => {
    const created: RoomType = {
      id: generateId('type'),
      name: input.name.trim(),
      category: input.category,
      capacity: Math.max(1, input.capacity),
      pricePerNight: Math.max(1, input.pricePerNight),
      areaSqm: Math.max(1, input.areaSqm),
      shortDescription: input.shortDescription.trim(),
      description: input.description.trim(),
      beds: input.beds.filter((b) => b.count > 0),
      amenities: input.amenities,
      beds24RoomId: input.beds24RoomId,
    };
    setRoomTypes((prev) => [...prev, created]);
    return created;
  }, []);

  const updateRoomType = useCallback((id: string, input: RoomTypeInput) => {
    setRoomTypes((prev) =>
      prev.map((rt) =>
        rt.id === id
          ? {
              ...rt,
              name: input.name.trim(),
              category: input.category,
              capacity: Math.max(1, input.capacity),
              pricePerNight: Math.max(1, input.pricePerNight),
              areaSqm: Math.max(1, input.areaSqm),
              shortDescription: input.shortDescription.trim(),
              description: input.description.trim(),
              beds: input.beds.filter((b) => b.count > 0),
              amenities: input.amenities,
              beds24RoomId: input.beds24RoomId,
            }
          : rt,
      ),
    );
  }, []);

  const deleteRoomType = useCallback((id: string) => {
    setRoomTypes((prev) => prev.filter((rt) => rt.id !== id));
    setUnits((prev) => prev.filter((u) => u.roomTypeId !== id));
    setDailyRates((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  const addUnit = useCallback((input: UnitInput): Unit => {
    const created: Unit = {
      id: generateId('unit'),
      roomTypeId: input.roomTypeId,
      label: input.label.trim() || 'Pokój',
      floor: input.floor.trim() || 'Parter',
      active: input.active,
      beds24UnitId: input.beds24UnitId,
    };
    setUnits((prev) => {
      const nextUnits = [...prev, created];
      setReservations((resPrev) =>
        reflowReservations(resPrev, nextUnits, [created.roomTypeId]).reservations,
      );
      return nextUnits;
    });
    return created;
  }, []);

  const updateUnit = useCallback(
    (id: string, patch: Partial<Omit<Unit, 'id' | 'roomTypeId'>>) => {
      setUnits((prev) => {
        const nextUnits = prev.map((u) => (u.id === id ? { ...u, ...patch } : u));
        const target = nextUnits.find((u) => u.id === id);
        if (target && patch.active !== undefined) {
          setReservations((resPrev) =>
            reflowReservations(resPrev, nextUnits, [target.roomTypeId]).reservations,
          );
        }
        return nextUnits;
      });
    },
    [],
  );

  const deleteUnit = useCallback((id: string) => {
    setUnits((prev) => {
      const target = prev.find((u) => u.id === id);
      const nextUnits = prev.filter((u) => u.id !== id);
      if (target) {
        setReservations((resPrev) =>
          reflowReservations(resPrev, nextUnits, [target.roomTypeId]).reservations,
        );
      }
      return nextUnits;
    });
  }, []);

  const addCustomAmenity = useCallback(
    (label: string): { id: string; label: string } => {
      const trimmed = label.trim();
      const normalized = normalizeSearchText(trimmed);

      for (const key of Object.keys(ROOM_AMENITY_LABELS) as BuiltInRoomAmenity[]) {
        if (normalizeSearchText(ROOM_AMENITY_LABELS[key]) === normalized) {
          return { id: key, label: ROOM_AMENITY_LABELS[key] };
        }
      }

      const existingCustom = customAmenities.find(
        (item) => normalizeSearchText(item.label) === normalized,
      );
      if (existingCustom) return existingCustom;

      const created: CustomAmenity = {
        id: generateId('amenity'),
        label: trimmed,
      };
      setCustomAmenities((prev) => [...prev, created]);
      return created;
    },
    [customAmenities],
  );

  const deleteCustomAmenity = useCallback((id: string) => {
    setCustomAmenities((prev) => prev.filter((item) => item.id !== id));
    setRoomTypes((prev) =>
      prev.map((rt) =>
        rt.amenities.includes(id)
          ? { ...rt, amenities: rt.amenities.filter((a) => a !== id) }
          : rt,
      ),
    );
  }, []);

  const setDailyRateRange = useCallback(
    (
      roomTypeId: string,
      startIso: string,
      endIsoInclusive: string,
      price: number | null,
    ) => {
      const from = startIso <= endIsoInclusive ? startIso : endIsoInclusive;
      const to = startIso <= endIsoInclusive ? endIsoInclusive : startIso;
      const count = diffDays(from, to) + 1;
      if (count <= 0) return;

      setDailyRates((prev) => {
        const typeMap = { ...(prev[roomTypeId] ?? {}) };
        for (let i = 0; i < count; i += 1) {
          const dayIso = addDays(from, i);
          if (price === null) {
            delete typeMap[dayIso];
          } else {
            typeMap[dayIso] = Math.max(1, Math.round(price));
          }
        }
        return { ...prev, [roomTypeId]: typeMap };
      });
    },
    [],
  );

  const addGuest = useCallback((input: GuestInput): Guest => {
    const firstName = input.firstName.trim();
    const lastName = input.lastName.trim();
    const fullName = `${firstName} ${lastName}`.trim();
    const created: Guest = {
      id: generateId('guest'),
      firstName,
      lastName,
      name: fullName,
      phone: input.phone.trim(),
      email: input.email.trim(),
      notes: (input.notes ?? '').trim(),
      createdAt: new Date().toISOString(),
    };

    setGuests((prev) => {
      const normalized = normalizeSearchText(fullName);
      const duplicate = prev.find((g) => normalizeSearchText(g.name) === normalized);
      if (duplicate) return prev;
      return [...prev, created].sort((a, b) => a.name.localeCompare(b.name, 'pl'));
    });

    return created;
  }, []);

  const updateGuest = useCallback((id: string, input: GuestInput) => {
    const firstName = input.firstName.trim();
    const lastName = input.lastName.trim();
    const nextFullName = `${firstName} ${lastName}`.trim();
    const nextPhone = input.phone.trim();
    const nextEmail = input.email.trim();
    const nextNotes = (input.notes ?? '').trim();

    let previousNormalizedName: string | null = null;

    setGuests((prev) => {
      const existing = prev.find((g) => g.id === id);
      if (existing) previousNormalizedName = normalizeSearchText(existing.name);
      return prev
        .map((guest) =>
          guest.id === id
            ? {
                ...guest,
                firstName,
                lastName,
                name: nextFullName,
                phone: nextPhone,
                email: nextEmail,
                notes: nextNotes,
              }
            : guest,
        )
        .sort((a, b) => a.name.localeCompare(b.name, 'pl'));
    });

    setReservations((prev) =>
      prev.map((res) => {
        const isLinked =
          res.guestId === id ||
          (previousNormalizedName !== null &&
            normalizeSearchText(res.guestName) === previousNormalizedName);
        if (!isLinked) return res;
        return {
          ...res,
          guestId: id,
          guestName: nextFullName,
          guestPhone: nextPhone,
        };
      }),
    );
  }, []);

  const deleteGuest = useCallback((id: string) => {
    setGuests((prev) => prev.filter((guest) => guest.id !== id));
    setReservations((prev) =>
      prev.map((res) => (res.guestId === id ? { ...res, guestId: undefined } : res)),
    );
  }, []);

  const syncGuestPhoneFromReservation = useCallback((input: ReservationInput) => {
    const trimmedPhone = input.guestPhone.trim();
    if (!trimmedPhone) return;

    setGuests((prev) => {
      const targetById = input.guestId
        ? prev.find((g) => g.id === input.guestId)
        : undefined;
      const targetByName = !targetById
        ? prev.find(
            (g) => normalizeSearchText(g.name) === normalizeSearchText(input.guestName),
          )
        : undefined;
      const target = targetById ?? targetByName;

      if (!target || target.phone === trimmedPhone) return prev;
      return prev.map((g) => (g.id === target.id ? { ...g, phone: trimmedPhone } : g));
    });
  }, []);

  const addReservation = useCallback(
    (input: ReservationInput): Reservation => {
      const unitLocked =
        input.status === 'checked_in' ? Boolean(input.unitId) || input.unitLocked : input.unitLocked;
      const created: Reservation = {
        ...input,
        unitLocked,
        id: generateId('res'),
        createdAt: new Date().toISOString(),
      };
      setReservations((prev) => {
        const next = [...prev, created];
        return reflowReservations(next, units, [created.roomTypeId]).reservations;
      });
      syncGuestPhoneFromReservation(input);
      return created;
    },
    [syncGuestPhoneFromReservation, units],
  );

  const updateReservation = useCallback(
    (id: string, input: ReservationInput) => {
      setReservations((prev) => {
        const existing = prev.find((item) => item.id === id);
        const unitLocked =
          input.status === 'checked_in'
            ? Boolean(input.unitId) || input.unitLocked
            : input.unitLocked;
        const next = prev.map((item) =>
          item.id === id ? { ...item, ...input, unitLocked } : item,
        );
        const touchedTypes = existing && existing.roomTypeId !== input.roomTypeId
          ? [existing.roomTypeId, input.roomTypeId]
          : [input.roomTypeId];
        return reflowReservations(next, units, touchedTypes).reservations;
      });
      syncGuestPhoneFromReservation(input);
    },
    [syncGuestPhoneFromReservation, units],
  );

  const updateReservationFinance = useCallback(
    (id: string, finance: ReservationFinance) => {
      setReservations((prev) =>
        prev.map((item) => (item.id === id ? { ...item, finance } : item)),
      );
    },
    [],
  );

  const deleteReservation = useCallback(
    (id: string) => {
      setReservations((prev) => {
        const target = prev.find((item) => item.id === id);
        const next = prev.filter((item) => item.id !== id);
        if (!target) return next;
        return reflowReservations(next, units, [target.roomTypeId]).reservations;
      });
    },
    [units],
  );

  const reflowAll = useCallback(() => {
    setReservations((prev) => reflowReservations(prev, units).reservations);
  }, [units]);

  const resetDemoData = useCallback(() => {
    const freshReservations = createSeedReservations();
    const freshGuests = deriveGuestsFromReservations(freshReservations);
    try {
      window.localStorage.setItem(SEED_VERSION_STORAGE_KEY, CURRENT_SEED_VERSION);
    } catch {
      // Ignoruj błędy localStorage
    }
    setRoomTypes(SEED_ROOM_TYPES);
    setUnits(SEED_UNITS);
    setReservations(freshReservations);
    setGuests(freshGuests);
    setDailyRates(createSeedDailyRates());
  }, []);

  return {
    roomTypes,
    units,
    reservations,
    guests,
    dailyRates,
    customAmenities,
    addRoomType,
    updateRoomType,
    deleteRoomType,
    addUnit,
    updateUnit,
    deleteUnit,
    addCustomAmenity,
    deleteCustomAmenity,
    setDailyRateRange,
    addGuest,
    updateGuest,
    deleteGuest,
    addReservation,
    updateReservation,
    updateReservationFinance,
    deleteReservation,
    reflowAll,
    resetDemoData,
  };
}
