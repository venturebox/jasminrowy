import type { Guest, Reservation } from '../types/schedule';

/**
 * Normalizuje tekst do wyszukiwania: małe litery, zredukowane spacje
 * oraz usunięte polskie znaki diakrytyczne (w tym ł -> l).
 */
export function normalizeSearchText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

/**
 * Zwraca same cyfry numeru telefonu (np. "+48 660 801 234" -> "48660801234").
 */
export function normalizePhoneDigits(value: string): string {
  return value.replace(/\D/g, '');
}

/**
 * Rozbija wpisaną frazę na imię i nazwisko (ostatnie słowo jako nazwisko przy 2+ słowach).
 * Np. "Robert Nowak" -> { firstName: "Robert", lastName: "Nowak" }
 *     "Anna Maria Kowalska" -> { firstName: "Anna Maria", lastName: "Kowalska" }
 *     "Robert" -> { firstName: "Robert", lastName: "" }
 */
export function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return { firstName: '', lastName: '' };
  }
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: '' };
  }
  return {
    firstName: parts.slice(0, -1).join(' '),
    lastName: parts[parts.length - 1],
  };
}

/**
 * Normalizuje obiekt gościa wczytany z localStorage (kompatybilność wsteczna
 * ze starszym formatem bez osobnych pól firstName, lastName, email).
 */
export function normalizeStoredGuest(raw: Partial<Guest> & { id: string; name?: string }): Guest {
  const fallbackName = (raw.name ?? '').trim();
  const split = splitFullName(fallbackName);
  const firstName = (raw.firstName ?? split.firstName).trim();
  const lastName = (raw.lastName ?? split.lastName).trim();
  const name = `${firstName} ${lastName}`.trim() || fallbackName;

  return {
    id: raw.id,
    firstName,
    lastName,
    name,
    phone: (raw.phone ?? '').trim(),
    email: (raw.email ?? '').trim(),
    notes: (raw.notes ?? '').trim(),
    createdAt: raw.createdAt ?? new Date().toISOString(),
  };
}

/**
 * Filtruje listę gości po imieniu/nazwisku (bez uwzględniania wielkości liter i polskich znaków),
 * adresie e-mail lub po fragmencie numeru telefonu.
 */
export function filterGuests(guests: Guest[], query: string): Guest[] {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) {
    return [...guests].sort((a, b) => a.name.localeCompare(b.name, 'pl'));
  }

  const queryDigits = normalizePhoneDigits(query);

  const scored: Array<{ guest: Guest; rank: number }> = [];

  for (const guest of guests) {
    const normalizedName = normalizeSearchText(guest.name);
    const normalizedEmail = normalizeSearchText(guest.email);
    const phoneDigits = normalizePhoneDigits(guest.phone);

    if (normalizedName === normalizedQuery) {
      scored.push({ guest, rank: 0 });
    } else if (normalizedName.startsWith(normalizedQuery)) {
      scored.push({ guest, rank: 1 });
    } else if (normalizedName.includes(normalizedQuery)) {
      scored.push({ guest, rank: 2 });
    } else if (normalizedEmail && normalizedEmail.includes(normalizedQuery)) {
      scored.push({ guest, rank: 3 });
    } else if (queryDigits.length >= 3 && phoneDigits.includes(queryDigits)) {
      scored.push({ guest, rank: 4 });
    }
  }

  return scored
    .sort((a, b) => a.rank - b.rank || a.guest.name.localeCompare(b.guest.name, 'pl'))
    .map((entry) => entry.guest);
}

/**
 * Sprawdza, czy w bazie istnieje już gość o dokładnie takiej samej nazwie
 * (bez uwzględniania wielkości liter i nadmiarowych spacji).
 */
export function hasExactGuestMatch(guests: Guest[], query: string): boolean {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return false;
  return guests.some((g) => normalizeSearchText(g.name) === normalizedQuery);
}

/**
 * Buduje początkową listę klientów na podstawie istniejących rezerwacji
 * (deduplikuje po znormalizowanej nazwie).
 */
export function deriveGuestsFromReservations(reservations: Reservation[]): Guest[] {
  const byName = new Map<string, Guest>();

  for (const res of reservations) {
    const trimmedName = res.guestName.trim();
    if (!trimmedName) continue;
    const key = normalizeSearchText(trimmedName);
    const existing = byName.get(key);
    if (!existing) {
      const { firstName, lastName } = splitFullName(trimmedName);
      byName.set(key, {
        id: res.guestId ?? `guest-${key.replace(/[^a-z0-9]+/g, '-')}`,
        firstName,
        lastName,
        name: trimmedName,
        phone: res.guestPhone.trim(),
        email: '',
        notes: '',
        createdAt: res.createdAt,
      });
    } else if (!existing.phone && res.guestPhone.trim()) {
      existing.phone = res.guestPhone.trim();
    }
  }

  return Array.from(byName.values()).sort((a, b) => a.name.localeCompare(b.name, 'pl'));
}

export function formatStaysPl(count: number): string {
  if (count === 1) return '1 pobyt';
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
    return `${count} pobyty`;
  }
  return `${count} pobytów`;
}
