import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  Check,
  Printer,
  ReceiptText,
  Trash2,
  UserRound,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
  RESERVATION_SOURCE_LABELS,
  RESERVATION_STATUS_META,
  type DailyRatesMap,
  type Guest,
  type GuestInput,
  type Reservation,
  type ReservationInput,
  type ReservationSource,
  type ReservationStatus,
  type RoomType,
  type Unit,
} from '../types/schedule';
import { activeUnitsOfType, minAvailableInRange } from '../utils/availability';
import { isStayStarted, validateReservationInput } from '../utils/collision';
import {
  diffDays,
  formatCurrencyPl,
  formatDatePl,
  formatNightsPl,
} from '../utils/dateUtils';
import {
  getDisabledReservationStatuses,
  resolveReservationFinance,
} from '../utils/finance';
import { normalizeSearchText } from '../utils/guestSearch';
import { calculateStayPrice } from '../utils/pricing';
import { printRegistrationCard } from '../utils/printRegistrationCard';
import { groupRoomTypes } from '../utils/roomGrouping';
import { RoomTypeSelect, StatusSelect } from './FormSelect';
import { GuestCombobox } from './GuestCombobox';

interface ReservationDetailViewProps {
  reservation: Reservation;
  roomTypes: RoomType[];
  units: Unit[];
  guests: Guest[];
  dailyRates?: DailyRatesMap;
  existingReservations: Reservation[];
  backLabel: string;
  onBack: () => void;
  onAddGuest: (input: GuestInput) => Guest;
  onSave: (input: ReservationInput, editId: string) => void;
  onDelete: (id: string) => void;
  onOpenFinance: (reservation: Reservation) => void;
  onOpenGuest?: (guestId: string) => void;
}

export function ReservationDetailView({
  reservation,
  roomTypes,
  units,
  guests,
  dailyRates,
  existingReservations,
  backLabel,
  onBack,
  onAddGuest,
  onSave,
  onDelete,
  onOpenFinance,
  onOpenGuest,
}: ReservationDetailViewProps) {
  const [roomTypeId, setRoomTypeId] = useState(reservation.roomTypeId);
  const [unitId, setUnitId] = useState<string | null>(reservation.unitId);
  const [unitLocked, setUnitLocked] = useState(reservation.unitLocked);
  const [guestId, setGuestId] = useState<string | undefined>(reservation.guestId);
  const [guestName, setGuestName] = useState(reservation.guestName);
  const [guestPhone, setGuestPhone] = useState(reservation.guestPhone);
  const [source, setSource] = useState<ReservationSource>(reservation.source);
  const [guestsCount, setGuestsCount] = useState(reservation.guestsCount);
  const [checkIn, setCheckIn] = useState(reservation.checkIn);
  const [checkOut, setCheckOut] = useState(reservation.checkOut);
  const [status, setStatus] = useState<ReservationStatus>(reservation.status);
  const [notes, setNotes] = useState(reservation.notes);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setRoomTypeId(reservation.roomTypeId);
    setUnitId(reservation.unitId);
    setUnitLocked(reservation.unitLocked);
    setGuestId(reservation.guestId);
    setGuestName(reservation.guestName);
    setGuestPhone(reservation.guestPhone);
    setSource(reservation.source);
    setGuestsCount(reservation.guestsCount);
    setCheckIn(reservation.checkIn);
    setCheckOut(reservation.checkOut);
    setStatus(reservation.status);
    setNotes(reservation.notes);
    setConfirmDelete(false);
    setSavedNotice(false);
  }, [reservation.id]);

  const activeUnitsForType = useMemo(
    () => activeUnitsOfType(roomTypeId, units),
    [roomTypeId, units],
  );

  const selectedRoomType = useMemo(
    () => roomTypes.find((t) => t.id === roomTypeId),
    [roomTypes, roomTypeId],
  );

  const roomTypeGroups = useMemo(() => groupRoomTypes(roomTypes), [roomTypes]);

  const availabilityByTypeId = useMemo(() => {
    const map: Record<string, { free: number; total: number }> = {};
    for (const rt of roomTypes) {
      const total = activeUnitsOfType(rt.id, units).length;
      const free = Math.max(
        0,
        minAvailableInRange(rt.id, checkIn, checkOut, existingReservations, units, reservation.id),
      );
      map[rt.id] = { free, total };
    }
    return map;
  }, [roomTypes, units, checkIn, checkOut, existingReservations, reservation.id]);

  const stayCountByGuestId = useMemo(() => {
    const counts = new Map<string, number>();
    const guestIdByName = new Map<string, string>();
    for (const g of guests) {
      guestIdByName.set(normalizeSearchText(g.name), g.id);
    }
    for (const res of existingReservations) {
      const matchedId = res.guestId ?? guestIdByName.get(normalizeSearchText(res.guestName));
      if (matchedId) {
        counts.set(matchedId, (counts.get(matchedId) ?? 0) + 1);
      }
    }
    return counts;
  }, [guests, existingReservations]);

  const selectedGuest = useMemo(() => {
    if (guestId) {
      const byId = guests.find((g) => g.id === guestId);
      if (byId) return byId;
    }
    const norm = normalizeSearchText(guestName);
    if (!norm) return null;
    return guests.find((g) => normalizeSearchText(g.name) === norm) ?? null;
  }, [guestId, guestName, guests]);

  const datesLocked = isStayStarted(reservation);
  const effectiveCheckIn = datesLocked ? reservation.checkIn : checkIn;
  const effectiveCheckOut = datesLocked ? reservation.checkOut : checkOut;

  const nights = diffDays(effectiveCheckIn, effectiveCheckOut);
  const stayPrice = useMemo(
    () => calculateStayPrice(selectedRoomType, effectiveCheckIn, effectiveCheckOut, dailyRates),
    [selectedRoomType, effectiveCheckIn, effectiveCheckOut, dailyRates],
  );
  const totalPrice = stayPrice.total;

  const finance = useMemo(
    () => resolveReservationFinance(reservation, totalPrice),
    [reservation, totalPrice],
  );

  const inputPayload: ReservationInput = useMemo(
    () => ({
      roomTypeId,
      unitId,
      unitLocked,
      source,
      externalId: reservation.externalId,
      guestId,
      guestName: guestName.trim(),
      guestPhone: guestPhone.trim(),
      guestsCount: Math.max(1, guestsCount),
      checkIn: effectiveCheckIn,
      checkOut: effectiveCheckOut,
      status,
      notes: notes.trim(),
    }),
    [
      roomTypeId,
      unitId,
      unitLocked,
      source,
      reservation.externalId,
      guestId,
      guestName,
      guestPhone,
      guestsCount,
      effectiveCheckIn,
      effectiveCheckOut,
      status,
      notes,
    ],
  );

  const validation = useMemo(
    () =>
      validateReservationInput(
        inputPayload,
        selectedRoomType,
        units,
        existingReservations,
        reservation.id,
      ),
    [inputPayload, selectedRoomType, units, existingReservations, reservation.id],
  );

  const minAvail = useMemo(() => {
    if (!roomTypeId || nights < 1) return 0;
    return minAvailableInRange(
      roomTypeId,
      effectiveCheckIn,
      effectiveCheckOut,
      existingReservations,
      units,
      reservation.id,
    );
  }, [roomTypeId, effectiveCheckIn, effectiveCheckOut, nights, existingReservations, units, reservation.id]);

  const isDirty =
    roomTypeId !== reservation.roomTypeId ||
    (unitId ?? null) !== (reservation.unitId ?? null) ||
    unitLocked !== Boolean(reservation.unitLocked) ||
    (guestId ?? undefined) !== (reservation.guestId ?? undefined) ||
    guestName.trim() !== reservation.guestName.trim() ||
    guestPhone.trim() !== (reservation.guestPhone ?? '').trim() ||
    source !== reservation.source ||
    guestsCount !== reservation.guestsCount ||
    effectiveCheckIn !== reservation.checkIn ||
    effectiveCheckOut !== reservation.checkOut ||
    status !== reservation.status ||
    notes.trim() !== (reservation.notes ?? '').trim();

  const handleRoomTypeChange = (nextTypeId: string) => {
    setRoomTypeId(nextTypeId);
    setUnitId(null);
    setUnitLocked(false);
    setSavedNotice(false);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!validation.valid) return;
    onSave(inputPayload, reservation.id);
    setSavedNotice(true);
  };

  const statusMeta = RESERVATION_STATUS_META[status];

  return (
    <div className="flex-1 overflow-y-auto bg-stone-50/60">
      <div className="mx-auto max-w-5xl space-y-5 px-4 py-5 sm:px-6">
        {/* Górny pasek nawigacji i akcji */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 shadow-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 transition hover:bg-stone-50 hover:text-stone-950"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {backLabel}
            </button>

            <div className="h-4 w-px bg-stone-200" />

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base font-bold text-stone-900">
                  {guestName.trim() || 'Rezerwacja'}
                </h1>
                <span
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusMeta.badgeBg}`}
                >
                  {statusMeta.label}
                </span>
                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600">
                  {RESERVATION_SOURCE_LABELS[source]}
                </span>
              </div>
              <p className="text-[11px] text-stone-500 tabular-nums">
                {formatDatePl(effectiveCheckIn)} – {formatDatePl(effectiveCheckOut)} ·{' '}
                {nights >= 1 ? formatNightsPl(nights) : '0 nocy'}
                {selectedRoomType ? ` · ${selectedRoomType.name}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                printRegistrationCard({
                  reservationId: reservation.id,
                  guestName: guestName.trim() || reservation.guestName,
                  guestPhone: guestPhone.trim() || undefined,
                  guestEmail: selectedGuest?.email || undefined,
                  roomTypeName: selectedRoomType?.name,
                  unitLabel: units.find((u) => u.id === unitId)?.label,
                  checkIn: effectiveCheckIn,
                  checkOut: effectiveCheckOut,
                  nights,
                  guestsCount,
                  totalCost: totalPrice,
                  paidAmount: finance.paidAmount,
                  remainingAmount: Math.max(0, totalPrice - finance.paidAmount),
                  notes: notes.trim() || undefined,
                })
              }
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 transition hover:bg-stone-50"
            >
              <Printer className="h-3.5 w-3.5 text-emerald-700" />
              Karta meldunkowa
            </button>
            <button
              type="button"
              onClick={() => onOpenFinance(reservation)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 transition hover:bg-stone-50"
            >
              <ReceiptText className="h-3.5 w-3.5 text-emerald-700" />
              Finanse i płatności
            </button>
          </div>
        </div>

        {/* Dwukolumnowy układ szczegółów */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Lewa kolumna: formularz edycji rezerwacji */}
          <form
            onSubmit={handleSubmit}
            className="space-y-5 rounded-xl border border-stone-200 bg-white p-5 shadow-xs lg:col-span-2"
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <h2 className="text-sm font-semibold text-stone-900">
                Szczegóły rezerwacji
              </h2>
              {savedNotice && !isDirty && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <Check className="h-3.5 w-3.5" />
                  Zapisano zmiany
                </span>
              )}
            </div>

            {!validation.valid && validation.error && (
              <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{validation.error}</span>
              </div>
            )}

            {validation.valid && validation.warning && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{validation.warning}</span>
              </div>
            )}

            {/* Gość */}
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="detail-res-guest"
                  className="mb-1 block text-xs font-medium text-stone-700"
                >
                  Gość *
                </label>
                <GuestCombobox
                  id="detail-res-guest"
                  value={guestName}
                  selectedGuestId={guestId}
                  guests={guests}
                  stayCountByGuestId={stayCountByGuestId}
                  onChangeText={(text) => {
                    if (text === '' && guestId) {
                      setGuestPhone('');
                    }
                    setGuestName(text);
                    setGuestId(undefined);
                    setSavedNotice(false);
                  }}
                  onSelectGuest={(guest) => {
                    setGuestId(guest.id);
                    setGuestName(guest.name);
                    if (guest.phone) setGuestPhone(guest.phone);
                    setSavedNotice(false);
                  }}
                  onCreateGuest={(query) => {
                    const parts = query.trim().split(/\s+/);
                    const created = onAddGuest({
                      firstName: parts[0] || 'Gość',
                      lastName: parts.slice(1).join(' '),
                      phone: guestPhone,
                      email: '',
                      notes: '',
                    });
                    setGuestId(created.id);
                    setGuestName(created.name);
                    setSavedNotice(false);
                  }}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-700">
                    Telefon kontaktowy
                  </label>
                  <input
                    type="tel"
                    value={guestPhone}
                    onChange={(e) => {
                      setGuestPhone(e.target.value);
                      setSavedNotice(false);
                    }}
                    placeholder="+48 600 000 000"
                    className="h-9 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-stone-700">
                    Liczba osób
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={guestsCount}
                    onChange={(e) => {
                      setGuestsCount(Math.max(1, Number(e.target.value) || 1));
                      setSavedNotice(false);
                    }}
                    className="h-9 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  />
                </div>
              </div>
            </div>

            {/* Pokój i jednostka */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="detail-res-room-type"
                  className="mb-1 block text-xs font-medium text-stone-700"
                >
                  Typ pokoju
                </label>
                <RoomTypeSelect
                  id="detail-res-room-type"
                  value={roomTypeId}
                  groups={roomTypeGroups}
                  availabilityByTypeId={availabilityByTypeId}
                  onChange={handleRoomTypeChange}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-700">
                  Pokój / jednostka
                </label>
                <select
                  value={unitLocked && unitId ? unitId : ''}
                  onChange={(e) => {
                    const nextUnit = e.target.value;
                    if (!nextUnit) {
                      setUnitId(null);
                      setUnitLocked(false);
                    } else {
                      setUnitId(nextUnit);
                      setUnitLocked(true);
                    }
                    setSavedNotice(false);
                  }}
                  className="h-9 w-full rounded-lg border border-stone-300 bg-white px-2.5 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                >
                  <option value="">
                    Automatycznie
                    {unitId && !unitLocked
                      ? ` (nr ${activeUnitsForType.find((u) => u.id === unitId)?.label ?? '—'})`
                      : ''}
                  </option>
                  {activeUnitsForType.map((u) => (
                    <option key={u.id} value={u.id}>
                      Pokój {u.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Daty i status */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-700">
                  Przyjazd
                </label>
                <input
                  type="date"
                  value={effectiveCheckIn}
                  disabled={datesLocked}
                  onChange={(e) => {
                    setCheckIn(e.target.value);
                    setSavedNotice(false);
                  }}
                  className="h-9 w-full rounded-lg border border-stone-300 px-2.5 text-sm text-stone-900 tabular-nums disabled:bg-stone-100 disabled:text-stone-500 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-stone-700">
                  Wyjazd
                </label>
                <input
                  type="date"
                  value={effectiveCheckOut}
                  disabled={datesLocked}
                  onChange={(e) => {
                    setCheckOut(e.target.value);
                    setSavedNotice(false);
                  }}
                  className="h-9 w-full rounded-lg border border-stone-300 px-2.5 text-sm text-stone-900 tabular-nums disabled:bg-stone-100 disabled:text-stone-500 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>
              <div>
                <label
                  htmlFor="detail-res-status"
                  className="mb-1 block text-xs font-medium text-stone-700"
                >
                  Status
                </label>
                <StatusSelect
                  id="detail-res-status"
                  value={status}
                  onChange={(nextStatus) => {
                    setStatus(nextStatus);
                    setSavedNotice(false);
                  }}
                  disabledReasons={getDisabledReservationStatuses(finance.paymentStatus)}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-stone-50 px-3 py-2 text-xs text-stone-600 tabular-nums">
              <span>
                Długość pobytu:{' '}
                <strong className="text-stone-900">
                  {nights >= 1 ? formatNightsPl(nights) : 'nieprawidłowy zakres'}
                </strong>
              </span>
              <span>
                Wolne pokoje tego typu:{' '}
                <strong className={minAvail > 0 ? 'text-emerald-700' : 'text-red-600'}>
                  {minAvail} szt.
                </strong>
              </span>
            </div>

            {/* Notatki */}
            <div>
              <label className="mb-1 block text-xs font-medium text-stone-700">
                Notatki do rezerwacji
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                  setSavedNotice(false);
                }}
                placeholder="np. późny przyjazd, łóżeczko dziecięce, preferencje pokoju..."
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
              />
            </div>

            {/* Stopka formularza */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4">
              {confirmDelete ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onDelete(reservation.id)}
                    className="h-9 rounded-lg bg-red-600 px-3.5 text-xs font-semibold text-white transition hover:bg-red-700"
                  >
                    Potwierdź usunięcie
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="h-9 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-600 hover:bg-stone-50"
                  >
                    Anuluj
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-red-600 transition hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Usuń rezerwację
                </button>
              )}

              <div className="flex items-center gap-2">
                {savedNotice && !isDirty && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                    <Check className="h-3.5 w-3.5" />
                    Zapisano
                  </span>
                )}
                <button
                  type="button"
                  onClick={onBack}
                  className="h-9 rounded-lg border border-stone-200 bg-white px-3.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50"
                >
                  Wróć
                </button>
                <button
                  type="submit"
                  disabled={!validation.valid || !isDirty}
                  className="h-9 rounded-lg bg-emerald-700 px-4 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Zapisz zmiany
                </button>
              </div>
            </div>
          </form>

          {/* Prawa kolumna: podsumowanie pobytu, finanse i profil klienta */}
          <div className="space-y-4">
            <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
                <CalendarDays className="h-3.5 w-3.5 text-emerald-700" />
                Podsumowanie i finanse
              </div>

              {nights >= 1 ? (
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between text-stone-600">
                    <span>Cena bazowa ({formatNightsPl(nights)})</span>
                    <span className="font-semibold text-stone-900 tabular-nums">
                      {formatCurrencyPl(totalPrice)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-stone-600">
                    <span>Status płatności</span>
                    <span className="font-semibold text-stone-900">
                      {PAYMENT_STATUS_LABEL[finance.paymentStatus]}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-stone-600">
                    <span>Wpłacono</span>
                    <span className="font-semibold text-emerald-700 tabular-nums">
                      {formatCurrencyPl(finance.paidAmount)}
                    </span>
                  </div>
                  {(() => {
                    const remainingAmount = Math.max(0, totalPrice - finance.paidAmount);
                    const isDue = remainingAmount > 0;
                    return (
                      <div
                        className={`mt-1 flex items-center justify-between rounded-lg border px-3 py-2.5 ${
                          isDue
                            ? 'border-rose-200 bg-rose-50/80'
                            : 'border-emerald-200 bg-emerald-50/70'
                        }`}
                      >
                        <span
                          className={`font-semibold ${
                            isDue ? 'text-rose-900' : 'text-emerald-900'
                          }`}
                        >
                          Pozostało do zapłaty
                        </span>
                        <span
                          className={`text-base font-bold tabular-nums ${
                            isDue ? 'text-rose-700' : 'text-emerald-700'
                          }`}
                        >
                          {formatCurrencyPl(remainingAmount)}
                        </span>
                      </div>
                    );
                  })()}
                  {finance.paymentMethod && (
                    <div className="text-[11px] text-stone-500">
                      Metoda: {PAYMENT_METHOD_LABEL[finance.paymentMethod]}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-stone-500">
                  Wybierz poprawny zakres dat, aby obliczyć koszt pobytu.
                </p>
              )}

              <button
                type="button"
                onClick={() => onOpenFinance(reservation)}
                className="mt-4 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 text-xs font-semibold text-stone-800 transition hover:bg-stone-100"
              >
                <ReceiptText className="h-3.5 w-3.5 text-emerald-700" />
                Zarządzaj płatnością
              </button>
            </div>

            {selectedGuest && onOpenGuest && (
              <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
                <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
                  <UserRound className="h-3.5 w-3.5 text-emerald-700" />
                  Profil klienta
                </div>
                <p className="text-sm font-semibold text-stone-900">
                  {selectedGuest.name}
                </p>
                {selectedGuest.phone && (
                  <p className="mt-0.5 text-xs text-stone-600">{selectedGuest.phone}</p>
                )}
                {selectedGuest.email && (
                  <p className="text-xs text-stone-500">{selectedGuest.email}</p>
                )}
                <button
                  type="button"
                  onClick={() => onOpenGuest(selectedGuest.id)}
                  className="mt-3 flex h-8 w-full items-center justify-center rounded-lg border border-stone-200 bg-white text-xs font-medium text-stone-700 transition hover:bg-stone-50"
                >
                  Otwórz kartę klienta
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
