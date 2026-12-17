import { CalendarPlus, ChevronRight, Mail, Phone, UserPlus } from 'lucide-react';
import { useMemo } from 'react';
import type { Guest, Reservation } from '../types/schedule';
import { formatDatePl } from '../utils/dateUtils';
import { formatStaysPl, normalizeSearchText } from '../utils/guestSearch';

interface GuestsViewProps {
  guests: Guest[];
  reservations: Reservation[];
  searchQuery: string;
  onSelectGuest: (guest: Guest) => void;
  onCreateReservationForGuest: (guest: Guest) => void;
  onAddNewGuest: (initialQuery?: string) => void;
}

interface GuestStats {
  stays: number;
  lastCheckIn: string | null;
}

export function GuestsView({
  guests,
  reservations,
  searchQuery,
  onSelectGuest,
  onCreateReservationForGuest,
  onAddNewGuest,
}: GuestsViewProps) {
  const statsByGuestId = useMemo(() => {
    const map = new Map<string, GuestStats>();
    const idByName = new Map<string, string>();
    for (const g of guests) {
      idByName.set(normalizeSearchText(g.name), g.id);
    }

    for (const res of reservations) {
      const matchedId = res.guestId ?? idByName.get(normalizeSearchText(res.guestName));
      if (!matchedId) continue;
      const existing = map.get(matchedId) ?? { stays: 0, lastCheckIn: null };
      existing.stays += 1;
      if (!existing.lastCheckIn || res.checkIn > existing.lastCheckIn) {
        existing.lastCheckIn = res.checkIn;
      }
      map.set(matchedId, existing);
    }
    return map;
  }, [guests, reservations]);

  if (guests.length === 0) {
    const trimmed = searchQuery.trim();
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
        <p className="text-sm font-medium text-stone-900">
          {trimmed
            ? `Nie znaleziono klienta dla „${trimmed}”`
            : 'Brak zapisanych klientów'}
        </p>
        <p className="mt-1 text-xs text-stone-500">
          Dodaj nowego klienta do bazy, aby przyspieszyć tworzenie kolejnych rezerwacji.
        </p>
        <button
          type="button"
          onClick={() => onAddNewGuest(trimmed)}
          className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 text-xs font-medium text-white transition hover:bg-emerald-800"
        >
          <UserPlus className="h-3.5 w-3.5" />
          {trimmed ? `Dodaj klienta „${trimmed}”` : 'Nowy klient'}
        </button>
      </div>
    );
  }

  return (
    <div className="schedule-scroll flex-1 overflow-auto bg-white pb-28 sm:pb-6">
      {/* Nagłówek tabeli (desktop) */}
      <div className="sticky top-0 z-10 hidden grid-cols-[minmax(180px,1.2fr)_minmax(200px,1.4fr)_minmax(140px,0.9fr)_auto] items-center gap-4 border-b border-stone-200 bg-stone-50 px-6 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500 sm:grid">
        <span>Klient</span>
        <span>Kontakt</span>
        <span>Historia pobytów</span>
        <span className="text-right">Akcja</span>
      </div>

      {/* Wiersze klientów */}
      <div className="divide-y divide-stone-200 border-b border-stone-200">
        {guests.map((guest) => {
          const stats = statsByGuestId.get(guest.id) ?? {
            stays: 0,
            lastCheckIn: null,
          };

          return (
            <div
              key={guest.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelectGuest(guest)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectGuest(guest);
                }
              }}
              className="grid cursor-pointer grid-cols-1 items-center gap-2 px-4 py-3.5 transition-colors hover:bg-stone-50/90 focus:bg-stone-50 focus:outline-none sm:grid-cols-[minmax(180px,1.2fr)_minmax(200px,1.4fr)_minmax(140px,0.9fr)_auto] sm:gap-4 sm:px-6"
            >
              {/* Imię i nazwisko */}
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-stone-900">
                  {guest.name}
                </div>
                <div className="mt-0.5 text-[11px] text-stone-400 sm:hidden">
                  {stats.stays > 0 ? formatStaysPl(stats.stays) : 'Brak pobytów'}
                  {stats.lastCheckIn ? ` · ostatni ${formatDatePl(stats.lastCheckIn)}` : ''}
                </div>
              </div>

              {/* Kontakt */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-600 tabular-nums">
                {guest.phone ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-stone-400" />
                    <span>{guest.phone}</span>
                  </span>
                ) : (
                  <span className="text-stone-400">Brak telefonu</span>
                )}
                {guest.email && (
                  <span className="inline-flex items-center gap-1.5 text-stone-500">
                    <Mail className="h-3.5 w-3.5 text-stone-400" />
                    <span className="truncate">{guest.email}</span>
                  </span>
                )}
              </div>

              {/* Pobyty (desktop) */}
              <div className="hidden text-xs tabular-nums sm:block">
                <div className="font-medium text-stone-800">
                  {stats.stays > 0 ? formatStaysPl(stats.stays) : 'Nowy klient'}
                </div>
                {stats.lastCheckIn && (
                  <div className="text-[11px] text-stone-400">
                    Ostatni przyjazd: {formatDatePl(stats.lastCheckIn)}
                  </div>
                )}
              </div>

              {/* Akcja */}
              <div className="flex items-center justify-start gap-2 sm:justify-end">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCreateReservationForGuest(guest);
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-700 transition hover:border-emerald-700/40 hover:bg-emerald-50 hover:text-emerald-800"
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  <span>Rezerwacja</span>
                </button>
                <ChevronRight
                  className="hidden h-4 w-4 text-stone-300 sm:block"
                  aria-hidden="true"
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
