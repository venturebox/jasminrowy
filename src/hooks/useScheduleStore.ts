import { useCallback, useEffect, useState } from 'react';
import { createSeedReservations, SEED_ROOMS } from '../data/seedData';
import type { Guest, GuestInput, Reservation, ReservationInput, Room } from '../types/schedule';
import {
  deriveGuestsFromReservations,
  normalizeSearchText,
  normalizeStoredGuest,
} from '../utils/guestSearch';

const RESERVATIONS_STORAGE_KEY = 'jasminowy_schedule_reservations_v1';
const GUESTS_STORAGE_KEY = 'jasminowy_schedule_guests_v1';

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
  addGuest: (input: GuestInput) => Guest;
  updateGuest: (id: string, input: GuestInput) => void;
  deleteGuest: (id: string) => void;
  addReservation: (input: ReservationInput) => Reservation;
  updateReservation: (id: string, input: ReservationInput) => void;
  deleteReservation: (id: string) => void;
  resetDemoData: () => void;
}

export function useScheduleStore(): ScheduleStore {
  const [rooms] = useState<Room[]>(SEED_ROOMS);
  const [reservations, setReservations] = useState<Reservation[]>(loadReservationsFromStorage);
  const [guests, setGuests] = useState<Guest[]>(() => loadGuestsFromStorage(reservations));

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

  const deleteReservation = useCallback((id: string) => {
    setReservations((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const resetDemoData = useCallback(() => {
    const freshReservations = createSeedReservations();
    const freshGuests = deriveGuestsFromReservations(freshReservations);
    setReservations(freshReservations);
    setGuests(freshGuests);
  }, []);

  return {
    rooms,
    reservations,
    guests,
    addGuest,
    updateGuest,
    deleteGuest,
    addReservation,
    updateReservation,
    deleteReservation,
    resetDemoData,
  };
}
