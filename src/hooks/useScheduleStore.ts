import { useCallback, useEffect, useState } from 'react';
import {
  createSeedDailyRates,
  createSeedReservations,
  SEED_ROOMS,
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
  type Room,
  type RoomInput,
} from '../types/schedule';
import { addDays, diffDays } from '../utils/dateUtils';
import {
  deriveGuestsFromReservations,
  normalizeSearchText,
  normalizeStoredGuest,
} from '../utils/guestSearch';

const ROOMS_STORAGE_KEY = 'jasminowy_schedule_rooms_v1';
const RESERVATIONS_STORAGE_KEY = 'jasminowy_schedule_reservations_v1';
const GUESTS_STORAGE_KEY = 'jasminowy_schedule_guests_v1';
const DAILY_RATES_STORAGE_KEY = 'jasminowy_schedule_daily_rates_v1';
const CUSTOM_AMENITIES_STORAGE_KEY = 'jasminowy_schedule_custom_amenities_v1';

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
    // Fallback na pustą listę własnych udogodnień
  }
  return [];
}

function loadDailyRatesFromStorage(): DailyRatesMap {
  try {
    const raw = window.localStorage.getItem(DAILY_RATES_STORAGE_KEY);
    if (!raw) {
      const seeded = createSeedDailyRates();
      window.localStorage.setItem(DAILY_RATES_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as DailyRatesMap;
    }
  } catch {
    // Fallback na przykładowy cennik
  }
  return createSeedDailyRates();
}

function normalizeStoredRoom(raw: Partial<Room> & { id: string }): Room {
  const seedFallback = SEED_ROOMS.find((r) => r.id === raw.id);
  return {
    id: raw.id,
    name: (raw.name ?? seedFallback?.name ?? 'Pokój').trim(),
    category: raw.category ?? seedFallback?.category ?? '2-osobowy',
    capacity: Math.max(1, Number(raw.capacity ?? seedFallback?.capacity ?? 2)),
    pricePerNight: Math.max(1, Number(raw.pricePerNight ?? seedFallback?.pricePerNight ?? 280)),
    floor: (raw.floor ?? seedFallback?.floor ?? 'Parter').trim() || 'Parter',
    areaSqm: Math.max(1, Number(raw.areaSqm ?? seedFallback?.areaSqm ?? 22)),
    shortDescription: (raw.shortDescription ?? seedFallback?.shortDescription ?? '').trim(),
    description: (raw.description ?? seedFallback?.description ?? '').trim(),
    beds: Array.isArray(raw.beds)
      ? raw.beds
      : (seedFallback?.beds ?? [{ type: 'double', count: 1 }]),
    amenities: Array.isArray(raw.amenities)
      ? raw.amenities
      : (seedFallback?.amenities ?? []),
    photos: Array.isArray(raw.photos) ? raw.photos : (seedFallback?.photos ?? []),
  };
}

function loadRoomsFromStorage(): Room[] {
  try {
    const raw = window.localStorage.getItem(ROOMS_STORAGE_KEY);
    if (!raw) {
      window.localStorage.setItem(ROOMS_STORAGE_KEY, JSON.stringify(SEED_ROOMS));
      return SEED_ROOMS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((item) => normalizeStoredRoom(item));
    }
  } catch {
    // Fallback na pokoje startowe
  }
  return SEED_ROOMS;
}

function loadReservationsFromStorage(): Reservation[] {
  try {
    const raw = window.localStorage.getItem(RESERVATIONS_STORAGE_KEY);
    if (!raw) {
      const seeded = createSeedReservations();
      window.localStorage.setItem(RESERVATIONS_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as Reservation[];
    }
  } catch {
    // W razie błędu parsowania / braku dostępu do localStorage zwróć dane startowe
  }
  return createSeedReservations();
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
  rooms: Room[];
  reservations: Reservation[];
  guests: Guest[];
  dailyRates: DailyRatesMap;
  customAmenities: CustomAmenity[];
  addRoom: (input: RoomInput) => Room;
  updateRoom: (id: string, input: RoomInput) => void;
  deleteRoom: (id: string) => void;
  addCustomAmenity: (label: string) => { id: string; label: string };
  deleteCustomAmenity: (id: string) => void;
  setDailyRateRange: (
    roomId: string,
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
  resetDemoData: () => void;
}

export function useScheduleStore(): ScheduleStore {
  const [rooms, setRooms] = useState<Room[]>(loadRoomsFromStorage);
  const [reservations, setReservations] = useState<Reservation[]>(loadReservationsFromStorage);
  const [guests, setGuests] = useState<Guest[]>(() => loadGuestsFromStorage(reservations));
  const [dailyRates, setDailyRates] = useState<DailyRatesMap>(loadDailyRatesFromStorage);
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
      // Ignoruj błędy limitu miejsca
    }
  }, [customAmenities]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ROOMS_STORAGE_KEY, JSON.stringify(rooms));
    } catch {
      // Ignoruj błędy limitu miejsca w trybie prywatnym
    }
  }, [rooms]);

  useEffect(() => {
    try {
      window.localStorage.setItem(DAILY_RATES_STORAGE_KEY, JSON.stringify(dailyRates));
    } catch {
      // Ignoruj błędy limitu miejsca w trybie prywatnym
    }
  }, [dailyRates]);

  useEffect(() => {
    try {
      window.localStorage.setItem(RESERVATIONS_STORAGE_KEY, JSON.stringify(reservations));
    } catch {
      // Ignoruj błędy limitu miejsca w trybie prywatnym
    }
  }, [reservations]);

  useEffect(() => {
    try {
      window.localStorage.setItem(GUESTS_STORAGE_KEY, JSON.stringify(guests));
    } catch {
      // Ignoruj błędy limitu miejsca w trybie prywatnym
    }
  }, [guests]);

  const addRoom = useCallback((input: RoomInput): Room => {
    const created: Room = {
      id: generateId('room'),
      name: input.name.trim(),
      category: input.category,
      capacity: Math.max(1, input.capacity),
      pricePerNight: Math.max(1, input.pricePerNight),
      floor: input.floor.trim() || 'Parter',
      areaSqm: Math.max(1, input.areaSqm),
      shortDescription: input.shortDescription.trim(),
      description: input.description.trim(),
      beds: input.beds.filter((b) => b.count > 0),
      amenities: input.amenities,
      photos: input.photos,
    };
    setRooms((prev) => [...prev, created]);
    return created;
  }, []);

  const updateRoom = useCallback((id: string, input: RoomInput) => {
    setRooms((prev) =>
      prev.map((room) =>
        room.id === id
          ? {
              ...room,
              name: input.name.trim(),
              category: input.category,
              capacity: Math.max(1, input.capacity),
              pricePerNight: Math.max(1, input.pricePerNight),
              floor: input.floor.trim() || 'Parter',
              areaSqm: Math.max(1, input.areaSqm),
              shortDescription: input.shortDescription.trim(),
              description: input.description.trim(),
              amenities: input.amenities,
              photos: input.photos,
            }
          : room,
      ),
    );
  }, []);

  const deleteRoom = useCallback((id: string) => {
    setRooms((prev) => prev.filter((room) => room.id !== id));
    setDailyRates((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  const addCustomAmenity = useCallback(
    (label: string): { id: string; label: string } => {
      const trimmed = label.trim();
      const normalized = normalizeSearchText(trimmed);

      // Sprawdź, czy istnieje wbudowane udogodnienie o tej nazwie
      for (const key of Object.keys(ROOM_AMENITY_LABELS) as BuiltInRoomAmenity[]) {
        if (normalizeSearchText(ROOM_AMENITY_LABELS[key]) === normalized) {
          return { id: key, label: ROOM_AMENITY_LABELS[key] };
        }
      }

      // Sprawdź, czy istnieje już w customAmenities
      const existingCustom = customAmenities.find(
        (item) => normalizeSearchText(item.label) === normalized,
      );
      if (existingCustom) {
        return existingCustom;
      }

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
    setRooms((prev) =>
      prev.map((room) =>
        room.amenities.includes(id)
          ? { ...room, amenities: room.amenities.filter((a) => a !== id) }
          : room,
      ),
    );
  }, []);

  const setDailyRateRange = useCallback(
    (
      roomId: string,
      startIso: string,
      endIsoInclusive: string,
      price: number | null,
    ) => {
      const from = startIso <= endIsoInclusive ? startIso : endIsoInclusive;
      const to = startIso <= endIsoInclusive ? endIsoInclusive : startIso;
      const count = diffDays(from, to) + 1;
      if (count <= 0) return;

      setDailyRates((prev) => {
        const roomMap = { ...(prev[roomId] ?? {}) };
        for (let i = 0; i < count; i += 1) {
          const dayIso = addDays(from, i);
          if (price === null) {
            delete roomMap[dayIso];
          } else {
            roomMap[dayIso] = Math.max(1, Math.round(price));
          }
        }
        return {
          ...prev,
          [roomId]: roomMap,
        };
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
      if (existing) {
        previousNormalizedName = normalizeSearchText(existing.name);
      }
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

    // Zsynchronizuj zaktualizowane nazwisko i telefon na powiązanych rezerwacjach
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
      prev.map((res) =>
        res.guestId === id ? { ...res, guestId: undefined } : res,
      ),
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

      return prev.map((g) =>
        g.id === target.id ? { ...g, phone: trimmedPhone } : g,
      );
    });
  }, []);

  const addReservation = useCallback(
    (input: ReservationInput): Reservation => {
      const created: Reservation = {
        ...input,
        id: generateId('res'),
        createdAt: new Date().toISOString(),
      };
      setReservations((prev) => [...prev, created]);
      syncGuestPhoneFromReservation(input);
      return created;
    },
    [syncGuestPhoneFromReservation],
  );

  const updateReservation = useCallback(
    (id: string, input: ReservationInput) => {
      setReservations((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...input } : item)),
      );
      syncGuestPhoneFromReservation(input);
    },
    [syncGuestPhoneFromReservation],
  );

  const updateReservationFinance = useCallback(
    (id: string, finance: ReservationFinance) => {
      setReservations((prev) =>
        prev.map((item) => (item.id === id ? { ...item, finance } : item)),
      );
    },
    [],
  );

  const deleteReservation = useCallback((id: string) => {
    setReservations((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const resetDemoData = useCallback(() => {
    const freshReservations = createSeedReservations();
    const freshGuests = deriveGuestsFromReservations(freshReservations);
    setRooms(SEED_ROOMS);
    setReservations(freshReservations);
    setGuests(freshGuests);
    setDailyRates(createSeedDailyRates());
  }, []);

  return {
    rooms,
    reservations,
    guests,
    dailyRates,
    customAmenities,
    addRoom,
    updateRoom,
    deleteRoom,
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
    resetDemoData,
  };
}
