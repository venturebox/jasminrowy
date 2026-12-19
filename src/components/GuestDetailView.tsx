import {
  AlertCircle,
  CalendarPlus,
  Check,
  ChevronRight,
  ReceiptText,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
  RESERVATION_STATUS_META,
  type DailyRatesMap,
  type Guest,
  type GuestInput,
  type Reservation,
  type RoomType,
  type Unit,
} from '../types/schedule';
import {
  diffDays,
  formatCurrencyPl,
  formatDatePl,
  formatNightsPl,
  todayIso,
} from '../utils/dateUtils';
import { resolveReservationFinance } from '../utils/finance';
import { normalizeSearchText } from '../utils/guestSearch';
import {
  calculateGuestProfileStats,
  getGuestReservations,
  splitGuestReservations,
} from '../utils/guestStats';
import { calculateStayPrice } from '../utils/pricing';

interface GuestDetailViewProps {
  guest: Guest;
  allGuests: Guest[];
  roomTypes: RoomType[];
  units: Unit[];
  reservations: Reservation[];
  dailyRates?: DailyRatesMap;
  onUpdateGuest: (id: string, input: GuestInput) => void;
  onDeleteGuest: (id: string) => void;
  onCreateReservation: (guest: Guest) => void;
  onSelectReservation: (reservation: Reservation) => void;
  onOpenFinance: (reservation: Reservation) => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function GuestDetailView({
  guest,
  allGuests,
  roomTypes,
  units,
  reservations,
  dailyRates,
  onUpdateGuest,
  onDeleteGuest,
  onCreateReservation,
  onSelectReservation,
  onOpenFinance,
}: GuestDetailViewProps) {
  const [firstName, setFirstName] = useState(guest.firstName);
  const [lastName, setLastName] = useState(guest.lastName);
  const [phone, setPhone] = useState(guest.phone);
  const [email, setEmail] = useState(guest.email);
  const [notes, setNotes] = useState(guest.notes);
  const [submittedOnce, setSubmittedOnce] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Synchronizuj formularz przy zmianie wybranego klienta (bez kasowania komunikatu "Zapisano" po zapisie tego samego klienta)
  useEffect(() => {
    setFirstName(guest.firstName);
    setLastName(guest.lastName);
    setPhone(guest.phone);
    setEmail(guest.email);
    setNotes(guest.notes);
    setSubmittedOnce(false);
    setSavedNotice(false);
    setConfirmDelete(false);
  }, [guest.id]);

  const today = todayIso();

  const guestReservations = useMemo(
    () => getGuestReservations(guest, reservations),
    [guest, reservations],
  );
  const { active: activeReservations, history: historicalReservations } = useMemo(
    () => splitGuestReservations(guestReservations, today),
    [guestReservations, today],
  );
  const stats = useMemo(
    () => calculateGuestProfileStats(guestReservations, roomTypes, dailyRates),
    [guestReservations, roomTypes, dailyRates],
  );
  const roomTypeById = useMemo(() => {
    const map = new Map<string, RoomType>();
    for (const r of roomTypes) map.set(r.id, r);
    return map;
  }, [roomTypes]);
  const unitById = useMemo(() => {
    const map = new Map<string, Unit>();
    for (const u of units) map.set(u.id, u);
    return map;
  }, [units]);

  const trimmedFirst = firstName.trim();
  const trimmedLast = lastName.trim();
  const trimmedPhone = phone.trim();
  const trimmedEmail = email.trim();
  const trimmedNotes = notes.trim();
  const fullName = `${trimmedFirst} ${trimmedLast}`.trim();

  const isDirty =
    trimmedFirst !== guest.firstName ||
    trimmedLast !== guest.lastName ||
    trimmedPhone !== guest.phone ||
    trimmedEmail !== guest.email ||
    trimmedNotes !== guest.notes;

  const duplicateGuest = useMemo(() => {
    if (!fullName) return null;
    const normalized = normalizeSearchText(fullName);
    return (
      allGuests.find(
        (g) => g.id !== guest.id && normalizeSearchText(g.name) === normalized,
      ) ?? null
    );
  }, [allGuests, guest.id, fullName]);

  const validationError = useMemo(() => {
    if (!trimmedFirst) return 'Podaj imię klienta.';
    if (!trimmedLast) return 'Podaj nazwisko klienta.';
    if (trimmedEmail && !EMAIL_RE.test(trimmedEmail)) {
      return 'Podaj poprawny adres e-mail (np. jan@domena.pl).';
    }
    if (duplicateGuest) {
      return `Inny klient o nazwie „${duplicateGuest.name}” już istnieje w bazie.`;
    }
    return null;
  }, [trimmedFirst, trimmedLast, trimmedEmail, duplicateGuest]);

  const showError =
    validationError !== null && (submittedOnce || duplicateGuest !== null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSubmittedOnce(true);
    if (validationError) return;

    onUpdateGuest(guest.id, {
      firstName: trimmedFirst,
      lastName: trimmedLast,
      phone: trimmedPhone,
      email: trimmedEmail,
      notes: trimmedNotes,
    });
    setSavedNotice(true);
  };

  return (
    <div className="schedule-scroll flex-1 overflow-auto bg-white pb-28 sm:pb-8">
      {/* Pasek kluczowych statystyk klienta */}
      <div className="grid grid-cols-2 divide-y divide-stone-200 border-b border-stone-200 bg-stone-50/50 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="px-4 py-3.5 sm:px-6">
          <div className="text-[11px] font-medium uppercase tracking-wider text-stone-400">
            Pobyty
          </div>
          <div className="mt-1 text-lg font-semibold text-stone-900 tabular-nums">
            {stats.staysCount}
          </div>
        </div>

        <div className="border-l border-stone-200 px-4 py-3.5 sm:border-l-0 sm:px-6">
          <div className="text-[11px] font-medium uppercase tracking-wider text-stone-400">
            Łącznie nocy
          </div>
          <div className="mt-1 text-lg font-semibold text-stone-900 tabular-nums">
            {stats.totalNights}
          </div>
        </div>

        <div className="px-4 py-3.5 sm:px-6">
          <div className="text-[11px] font-medium uppercase tracking-wider text-stone-400">
            Wartość pobytów
          </div>
          <div className="mt-1 text-lg font-semibold text-emerald-800 tabular-nums">
            {formatCurrencyPl(stats.totalSpent)}
          </div>
        </div>

        <div className="border-l border-stone-200 px-4 py-3.5 sm:border-l-0 sm:px-6">
          <div className="text-[11px] font-medium uppercase tracking-wider text-stone-400">
            Ostatni przyjazd
          </div>
          <div className="mt-1 text-lg font-semibold text-stone-900 tabular-nums">
            {stats.lastCheckIn ? formatDatePl(stats.lastCheckIn) : '—'}
          </div>
        </div>
      </div>

      {/* Główny układ 2-kolumnowy: Dane klienta | Historia rezerwacji */}
      <div className="grid grid-cols-1 divide-y divide-stone-200 lg:grid-cols-[380px_1fr] lg:divide-x lg:divide-y-0">
        {/* Lewa kolumna: Edycja danych klienta */}
        <section className="px-4 py-5 sm:px-6">
          <h2 className="text-sm font-semibold text-stone-900">Dane klienta</h2>

          <form
            onSubmit={handleSubmit}
            className="mt-4 space-y-3.5"
            onChange={() => {
              if (savedNotice) setSavedNotice(false);
            }}
          >
            {showError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span className="font-medium leading-relaxed">{validationError}</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="detail-first-name"
                  className="mb-1 block text-xs font-medium text-stone-700"
                >
                  Imię *
                </label>
                <input
                  id="detail-first-name"
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="h-10 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>

              <div>
                <label
                  htmlFor="detail-last-name"
                  className="mb-1 block text-xs font-medium text-stone-700"
                >
                  Nazwisko *
                </label>
                <input
                  id="detail-last-name"
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="h-10 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="detail-phone"
                className="mb-1 block text-xs font-medium text-stone-700"
              >
                Telefon
              </label>
              <input
                id="detail-phone"
                type="tel"
                placeholder="+48 604 218 930"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-10 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 placeholder:text-stone-400 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
              />
            </div>

            <div>
              <label
                htmlFor="detail-email"
                className="mb-1 block text-xs font-medium text-stone-700"
              >
                Adres e-mail
              </label>
              <input
                id="detail-email"
                type="email"
                placeholder="marek.kowalczyk@poczta.pl"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-10 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
              />
            </div>

            <div>
              <label
                htmlFor="detail-notes"
                className="mb-1 block text-xs font-medium text-stone-700"
              >
                Stałe uwagi o kliencie
              </label>
              <textarea
                id="detail-notes"
                rows={3}
                placeholder="Preferowany pokój, alergie, stały gość, faktura VAT..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full resize-none rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <div>
                {savedNotice && !isDirty && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                    <Check className="h-3.5 w-3.5" />
                    Zapisano zmiany
                  </span>
                )}
              </div>

              <button
                type="submit"
                disabled={!isDirty || duplicateGuest !== null}
                className="h-9 rounded-lg bg-emerald-700 px-4 text-xs font-medium text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-stone-200 disabled:text-stone-400"
              >
                Zapisz zmiany
              </button>
            </div>
          </form>

          {/* Sekcja usuwania klienta */}
          <div className="mt-6 border-t border-stone-200 pt-4">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Usuń klienta z bazy
              </button>
            ) : (
              <div className="space-y-2.5 rounded-lg border border-red-200 bg-red-50/70 p-3">
                <p className="text-xs text-red-900">
                  Usunąć klienta <strong>{guest.name}</strong> z bazy? Dotychczasowe rezerwacje pozostaną w harmonogramie.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onDeleteGuest(guest.id)}
                    className="h-8 rounded-lg bg-red-600 px-3 text-xs font-medium text-white transition hover:bg-red-700"
                  >
                    Potwierdź usunięcie
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="h-8 rounded-lg px-2.5 text-xs font-medium text-stone-600 hover:bg-stone-200/70"
                  >
                    Anuluj
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Prawa kolumna: Aktywne rezerwacje (góra) + Historia rezerwacji (dół) */}
        <section className="flex flex-col">
          {/* Sekcja 1: Aktywne rezerwacje (trwające + nadchodzące) */}
          <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3.5 sm:px-6">
            <h2 className="text-sm font-semibold text-stone-900 tabular-nums">
              Aktywne rezerwacje ({activeReservations.length})
            </h2>
            <button
              type="button"
              onClick={() => onCreateReservation(guest)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-700 transition hover:border-emerald-700/40 hover:bg-emerald-50 hover:text-emerald-800"
            >
              <CalendarPlus className="h-3.5 w-3.5" />
              <span>Nowa rezerwacja</span>
            </button>
          </div>

          {activeReservations.length === 0 ? (
            <div className="flex items-center justify-between gap-3 border-b border-stone-200 px-4 py-4 text-xs text-stone-500 sm:px-6">
              <span>Brak aktywnych lub nadchodzących rezerwacji.</span>
              <button
                type="button"
                onClick={() => onCreateReservation(guest)}
                className="shrink-0 font-medium text-emerald-700 hover:underline"
              >
                + Dodaj rezerwację
              </button>
            </div>
          ) : (
            <div className="divide-y divide-stone-200 border-b border-stone-200">
              {activeReservations.map((res) => {
                const roomType = roomTypeById.get(res.roomTypeId);
                const unit = res.unitId ? unitById.get(res.unitId) : undefined;
                const nights = Math.max(1, diffDays(res.checkIn, res.checkOut));
                const cost = calculateStayPrice(roomType, res.checkIn, res.checkOut, dailyRates).total;
                const statusMeta = RESERVATION_STATUS_META[res.status];
                const finance = resolveReservationFinance(res, cost);

                const daysUntil = diffDays(today, res.checkIn);
                const timingLabel =
                  daysUntil <= 0
                    ? 'Trwa obecnie'
                    : daysUntil === 1
                      ? 'Jutro'
                      : `Za ${daysUntil} dni`;
                const timingClass =
                  daysUntil <= 0
                    ? 'bg-emerald-700 text-white'
                    : 'bg-stone-100 text-stone-700';

                const paymentBadgeClass =
                  finance.paymentStatus === 'paid'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : finance.paymentStatus === 'partial'
                      ? 'border-amber-200 bg-amber-50 text-amber-900'
                      : 'border-rose-200 bg-rose-50 text-rose-800';

                return (
                  <div
                    key={res.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectReservation(res)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectReservation(res);
                      }
                    }}
                    className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-stone-50/80 focus:bg-stone-50 focus:outline-none sm:flex-nowrap sm:px-6"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-stone-900 tabular-nums">
                          {formatDatePl(res.checkIn)} – {formatDatePl(res.checkOut)}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${timingClass}`}
                        >
                          {timingLabel}
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-2 py-0.5 text-[11px] font-medium text-stone-700">
                          <span
                            className={`h-2 w-2 rounded-xs ${statusMeta.dotColor}`}
                          />
                          {statusMeta.label}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${paymentBadgeClass}`}
                        >
                          {PAYMENT_STATUS_LABEL[finance.paymentStatus]}
                          {finance.paymentMethod && (
                            <span className="opacity-75">
                              · {PAYMENT_METHOD_LABEL[finance.paymentMethod]}
                            </span>
                          )}
                        </span>
                        {finance.invoice && (
                          <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-600 tabular-nums">
                            {finance.invoice.number}
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500 tabular-nums">
                        <span className="font-medium text-stone-700">
                          {roomType?.name ?? res.roomTypeId}
                          {unit ? ` · nr ${unit.label}` : ''}
                        </span>
                        <span className="text-stone-300">·</span>
                        <span>{formatNightsPl(nights)}</span>
                        <span className="text-stone-300">·</span>
                        <span>{res.guestsCount} os.</span>
                      </div>

                      {res.notes && (
                        <p className="mt-1 truncate text-xs text-stone-400">
                          {res.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2.5">
                      <span className="text-sm font-semibold text-stone-900 tabular-nums">
                        {formatCurrencyPl(cost)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenFinance(res);
                        }}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-700 transition hover:border-emerald-700/40 hover:bg-emerald-50 hover:text-emerald-800"
                      >
                        <ReceiptText className="h-3.5 w-3.5" />
                        <span>Finanse</span>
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
          )}

          {/* Sekcja 2: Historia rezerwacji (wyłącznie zakończone pobyty) */}
          <div className="flex items-center justify-between border-b border-stone-200 bg-stone-50/70 px-4 py-2.5 sm:px-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500 tabular-nums">
              Historia rezerwacji ({historicalReservations.length})
            </h2>
          </div>

          {historicalReservations.length === 0 ? (
            <div className="px-4 py-6 text-xs text-stone-400 sm:px-6">
              Brak zakończonych pobytów w historii.
            </div>
          ) : (
            <div className="divide-y divide-stone-200 border-b border-stone-200">
              {historicalReservations.map((res) => {
                const roomType = roomTypeById.get(res.roomTypeId);
                const unit = res.unitId ? unitById.get(res.unitId) : undefined;
                const nights = Math.max(1, diffDays(res.checkIn, res.checkOut));
                const cost = calculateStayPrice(roomType, res.checkIn, res.checkOut, dailyRates).total;
                const finance = resolveReservationFinance(res, cost);

                const paymentBadgeClass =
                  finance.paymentStatus === 'paid'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : finance.paymentStatus === 'partial'
                      ? 'border-amber-200 bg-amber-50 text-amber-900'
                      : 'border-rose-200 bg-rose-50 text-rose-800';

                return (
                  <div
                    key={res.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectReservation(res)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectReservation(res);
                      }
                    }}
                    className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 bg-stone-50/25 px-4 py-3.5 text-left transition-colors hover:bg-stone-50 focus:bg-stone-50 focus:outline-none sm:flex-nowrap sm:px-6"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-stone-700 tabular-nums">
                          {formatDatePl(res.checkIn)} – {formatDatePl(res.checkOut)}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${paymentBadgeClass}`}
                        >
                          {PAYMENT_STATUS_LABEL[finance.paymentStatus]}
                          {finance.paymentMethod && (
                            <span className="opacity-75">
                              · {PAYMENT_METHOD_LABEL[finance.paymentMethod]}
                            </span>
                          )}
                        </span>
                        {finance.invoice && (
                          <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-medium text-stone-600 tabular-nums">
                            {finance.invoice.number}
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500 tabular-nums">
                        <span className="font-medium text-stone-600">
                          {roomType?.name ?? res.roomTypeId}
                          {unit ? ` · nr ${unit.label}` : ''}
                        </span>
                        <span className="text-stone-300">·</span>
                        <span>{formatNightsPl(nights)}</span>
                        <span className="text-stone-300">·</span>
                        <span>{res.guestsCount} os.</span>
                      </div>

                      {res.notes && (
                        <p className="mt-1 truncate text-xs text-stone-400">
                          {res.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-2.5">
                      <span className="text-sm font-semibold text-stone-700 tabular-nums">
                        {formatCurrencyPl(cost)}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenFinance(res);
                        }}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-700 transition hover:border-emerald-700/40 hover:bg-emerald-50 hover:text-emerald-800"
                      >
                        <ReceiptText className="h-3.5 w-3.5" />
                        <span>Finanse</span>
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
          )}
        </section>
      </div>
    </div>
  );
}
