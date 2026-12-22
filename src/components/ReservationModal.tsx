import { AlertCircle, AlertTriangle, Trash2, X } from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type TransitionEvent,
} from 'react';
import {
  RESERVATION_SOURCE_LABELS,
  type DailyRatesMap,
  type Guest,
  type GuestInput,
  type Reservation,
  type ReservationInput,
  type ReservationSource,
  type ReservationStatus,
  type RoomBlock,
  type RoomType,
  type Unit,
} from '../types/schedule';
import {
  activeUnitsOfType,
  minAvailableInRange,
  suggestRoomType,
} from '../utils/availability';
import { isStayStarted, validateReservationInput } from '../utils/collision';
import { addDays, diffDays, formatCurrencyPl, formatNightsPl, todayIso } from '../utils/dateUtils';
import { getDisabledReservationStatuses } from '../utils/finance';
import { normalizeSearchText } from '../utils/guestSearch';
import { calculateStayPrice } from '../utils/pricing';
import { groupRoomTypes } from '../utils/roomGrouping';
import { RoomTypeSelect, StatusSelect } from './FormSelect';
import { GuestCombobox } from './GuestCombobox';
import { NewGuestForm } from './NewGuestForm';

export interface ReservationModalDraft {
  mode: 'create' | 'edit';
  reservation?: Reservation;
  initialRoomTypeId?: string;
  initialUnitId?: string | null;
  initialCheckIn?: string;
  initialCheckOut?: string;
  initialGuest?: Guest;
  initialView?: 'reservation' | 'new_guest';
  initialNewGuestQuery?: string;
}

interface ReservationModalProps {
  draft: ReservationModalDraft | null;
  roomTypes: RoomType[];
  units: Unit[];
  guests: Guest[];
  dailyRates?: DailyRatesMap;
  roomBlocks?: RoomBlock[];
  existingReservations: Reservation[];
  onAddGuest: (input: GuestInput) => Guest;
  onClose: () => void;
  onSave: (input: ReservationInput, editId?: string) => void;
  onDelete: (id: string) => void;
}

export function ReservationModal({
  draft,
  roomTypes,
  units,
  guests,
  dailyRates,
  roomBlocks = [],
  existingReservations,
  onAddGuest,
  onClose,
  onSave,
  onDelete,
}: ReservationModalProps) {
  const isOpen = draft !== null;

  // Ostatni otwarty draft utrzymuje tytuł/tryb podczas płynnego wyjazdu panelu
  const [lastDraft, setLastDraft] = useState<ReservationModalDraft | null>(draft);
  const [drawerView, setDrawerView] = useState<'reservation' | 'new_guest'>('reservation');
  const [newGuestInitialQuery, setNewGuestInitialQuery] = useState('');
  const guestInputRef = useRef<HTMLInputElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);

  const [roomTypeId, setRoomTypeId] = useState(() => roomTypes[0]?.id ?? '');
  const [roomTypeManual, setRoomTypeManual] = useState(false);
  const [unitId, setUnitId] = useState<string | null>(null);
  const [unitLocked, setUnitLocked] = useState(false);
  const [source, setSource] = useState<ReservationSource>('direct');
  const [guestId, setGuestId] = useState<string | undefined>(undefined);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [justCreatedGuest, setJustCreatedGuest] = useState(false);
  const [guestsCount, setGuestsCount] = useState(2);
  const [checkIn, setCheckIn] = useState(() => todayIso());
  const [checkOut, setCheckOut] = useState(() => addDays(todayIso(), 3));
  const [status, setStatus] = useState<ReservationStatus>('pending');
  const [notes, setNotes] = useState('');
  const [submittedOnce, setSubmittedOnce] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Przy nowym drafcie wypełnij pola; przy zamykaniu (draft === null) nic nie zmieniamy,
  // aby wyjazd panelu nie wywoływał żadnych dodatkowych przerysowań.
  useEffect(() => {
    if (!draft) return;

    const nextCheckIn = draft.reservation?.checkIn ?? draft.initialCheckIn ?? todayIso();
    const nextCheckOut =
      draft.reservation?.checkOut ?? draft.initialCheckOut ?? addDays(nextCheckIn, 3);
    const nextGuests = draft.reservation?.guestsCount ?? 2;
    const suggested =
      draft.reservation?.roomTypeId ??
      draft.initialRoomTypeId ??
      suggestRoomType(
        nextGuests,
        nextCheckIn,
        nextCheckOut,
        roomTypes,
        existingReservations,
        units,
      )?.id ??
      roomTypes[0]?.id ??
      '';
    const nextType = roomTypes.find((r) => r.id === suggested);
    const initUnit = draft.reservation?.unitId ?? draft.initialUnitId ?? null;

    setLastDraft(draft);
    setDrawerView(draft.initialView ?? 'reservation');
    setNewGuestInitialQuery(draft.initialNewGuestQuery ?? '');
    setRoomTypeId(suggested);
    setRoomTypeManual(Boolean(draft.reservation || draft.initialRoomTypeId));
    setUnitId(initUnit);
    setUnitLocked(
      draft.reservation?.unitLocked ?? Boolean(draft.initialUnitId),
    );
    setSource(draft.reservation?.source ?? 'direct');
    setGuestId(draft.reservation?.guestId ?? draft.initialGuest?.id);
    setGuestName(draft.reservation?.guestName ?? draft.initialGuest?.name ?? '');
    setGuestPhone(draft.reservation?.guestPhone ?? draft.initialGuest?.phone ?? '');
    setJustCreatedGuest(false);
    setGuestsCount(
      draft.reservation?.guestsCount ?? Math.min(2, nextType?.capacity ?? 2),
    );
    setCheckIn(nextCheckIn);
    setCheckOut(nextCheckOut);
    setStatus(draft.reservation?.status ?? 'pending');
    setNotes(draft.reservation?.notes ?? '');
    setSubmittedOnce(false);
    setConfirmDelete(false);
  }, [draft, roomTypes, units, existingReservations]);

  // Zamykanie klawiszem Escape: z widoku Nowy klient wraca do rezerwacji (chyba że otwarto bezpośrednio jako Nowy klient)
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        if (drawerView === 'new_guest' && draft?.initialView !== 'new_guest') {
          setDrawerView('reservation');
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, drawerView, draft?.initialView, onClose]);

  const activeDraft = draft ?? lastDraft;
  const originalReservation = activeDraft?.reservation;
  const hasChanges =
    !originalReservation ||
    roomTypeId !== originalReservation.roomTypeId ||
    (unitId ?? null) !== (originalReservation.unitId ?? null) ||
    unitLocked !== Boolean(originalReservation.unitLocked) ||
    source !== originalReservation.source ||
    (guestId ?? undefined) !== (originalReservation.guestId ?? undefined) ||
    guestName.trim() !== originalReservation.guestName.trim() ||
    guestPhone.trim() !== (originalReservation.guestPhone ?? '').trim() ||
    guestsCount !== originalReservation.guestsCount ||
    checkIn !== originalReservation.checkIn ||
    checkOut !== originalReservation.checkOut ||
    status !== originalReservation.status ||
    notes.trim() !== (originalReservation.notes ?? '').trim();
  const isEdit = activeDraft?.mode === 'edit' && Boolean(activeDraft.reservation);
  const editingId = activeDraft?.reservation?.id;
  const datesLocked = Boolean(
    isEdit && activeDraft?.reservation && isStayStarted(activeDraft.reservation),
  );

  const roomTypeGroups = useMemo(() => groupRoomTypes(roomTypes), [roomTypes]);

  const availabilityByTypeId = useMemo(() => {
    const map: Record<string, { free: number; total: number }> = {};
    for (const rt of roomTypes) {
      const total = activeUnitsOfType(rt.id, units).length;
      const free = Math.max(
        0,
        minAvailableInRange(
          rt.id,
          checkIn,
          checkOut,
          existingReservations,
          units,
          editingId,
          roomBlocks,
          source,
        ),
      );
      map[rt.id] = { free, total };
    }
    return map;
  }, [roomTypes, units, checkIn, checkOut, existingReservations, editingId, roomBlocks, source]);

  const activeUnitsForSelectedType = useMemo(
    () => activeUnitsOfType(roomTypeId, units),
    [roomTypeId, units],
  );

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

  const selectedRoomType = useMemo(
    () => roomTypes.find((r) => r.id === roomTypeId),
    [roomTypes, roomTypeId],
  );

  const inputPayload: ReservationInput = useMemo(
    () => ({
      roomTypeId,
      unitId,
      unitLocked,
      source,
      externalId: activeDraft?.reservation?.externalId,
      guestId,
      guestName: guestName.trim(),
      guestPhone: guestPhone.trim(),
      guestsCount,
      checkIn: datesLocked && activeDraft?.reservation ? activeDraft.reservation.checkIn : checkIn,
      checkOut: datesLocked && activeDraft?.reservation ? activeDraft.reservation.checkOut : checkOut,
      status,
      notes: notes.trim(),
    }),
    [
      roomTypeId,
      unitId,
      unitLocked,
      source,
      activeDraft?.reservation,
      guestId,
      guestName,
      guestPhone,
      guestsCount,
      datesLocked,
      checkIn,
      checkOut,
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
        editingId,
        undefined,
        roomBlocks,
      ),
    [inputPayload, selectedRoomType, units, existingReservations, editingId, roomBlocks],
  );

  const nights = checkIn && checkOut ? diffDays(checkIn, checkOut) : 0;
  const stayPrice = useMemo(
    () => calculateStayPrice(selectedRoomType, checkIn, checkOut, dailyRates),
    [selectedRoomType, checkIn, checkOut, dailyRates],
  );
  const totalPrice = stayPrice.total;

  const showError =
    isOpen &&
    validation.error !== null &&
    (submittedOnce || validation.conflict !== null || nights < 1);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSubmittedOnce(true);
    if (!validation.valid) return;
    onSave(inputPayload, editingId);
  };

  const handleDrawerTransitionEnd = (e: TransitionEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget || e.propertyName !== 'transform') return;
    if (isOpen && !isEdit && drawerView === 'reservation') {
      guestInputRef.current?.focus({ preventScroll: true });
    }
  };

  const handleSaveNewGuest = (guestInput: GuestInput) => {
    const created = onAddGuest(guestInput);
    if (activeDraft?.initialView === 'new_guest') {
      onClose();
      return;
    }
    setGuestId(created.id);
    setGuestName(created.name);
    if (created.phone) {
      setGuestPhone(created.phone);
    }
    setJustCreatedGuest(true);
    setDrawerView('reservation');
  };

  const handleSelectExistingFromNewGuest = (guest: Guest) => {
    if (activeDraft?.initialView === 'new_guest') {
      onClose();
      return;
    }
    setGuestId(guest.id);
    setGuestName(guest.name);
    setGuestPhone(guest.phone);
    setJustCreatedGuest(false);
    setDrawerView('reservation');
  };

  return (
    <>
      {/* Niezależna warstwa tła — animuje wyłącznie opacity na GPU */}
      <div
        onClick={onClose}
        aria-hidden="true"
        className={`fixed inset-0 z-40 bg-stone-950/30 transition-opacity duration-200 ease-out ${
          isOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      {/* Stale zamontowany panel boczny — 100% animacja transform: translate3d na kompozytorze GPU */}
      <div
        role="dialog"
        aria-modal={isOpen}
        aria-hidden={!isOpen}
        aria-labelledby="reservation-modal-title"
        inert={!isOpen || undefined}
        onTransitionEnd={handleDrawerTransitionEnd}
        style={{
          transform: isOpen ? 'translate3d(0, 0, 0)' : 'translate3d(100%, 0, 0)',
          transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
          contain: 'layout paint style',
        }}
        className={`fixed top-0 right-0 z-50 flex h-dvh w-full max-w-sm flex-col border-l border-stone-200 bg-white shadow-[-8px_0_24px_-12px_rgba(28,25,23,0.2)] will-change-transform sm:w-96 lg:w-1/4 lg:min-w-[340px] lg:max-w-none ${
          isOpen ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        {drawerView === 'new_guest' ? (
          <NewGuestForm
            initialQuery={newGuestInitialQuery}
            initialPhone={guestPhone}
            existingGuests={guests}
            onBack={() =>
              activeDraft?.initialView === 'new_guest'
                ? onClose()
                : setDrawerView('reservation')
            }
            onCloseDrawer={onClose}
            onSaveGuest={handleSaveNewGuest}
            onSelectExistingGuest={handleSelectExistingFromNewGuest}
          />
        ) : (
          <>
        {/* Nagłówek */}
        <div className="flex shrink-0 items-center justify-between border-b border-stone-200 px-5 py-3.5">
          <h2
            id="reservation-modal-title"
            className="text-base font-semibold text-stone-900"
          >
            {isEdit ? 'Edycja rezerwacji' : 'Nowa rezerwacja'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Przewijana treść formularza */}
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
            {showError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span className="leading-relaxed font-medium">{validation.error}</span>
              </div>
            )}

            {isOpen && !showError && validation.warning && (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>{validation.warning}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="res-room-type"
                className="mb-1 flex items-center justify-between text-xs font-medium text-stone-700"
              >
                <span>Typ pokoju</span>
                {availabilityByTypeId[roomTypeId] && (
                  <span className="font-normal text-stone-500 tabular-nums">
                    wolne: {availabilityByTypeId[roomTypeId].free} z{' '}
                    {availabilityByTypeId[roomTypeId].total}
                  </span>
                )}
              </label>
              <RoomTypeSelect
                id="res-room-type"
                value={roomTypeId}
                groups={roomTypeGroups}
                availabilityByTypeId={availabilityByTypeId}
                onChange={(nextTypeId) => {
                  setRoomTypeId(nextTypeId);
                  setRoomTypeManual(true);
                  setUnitId(null);
                  setUnitLocked(false);
                }}
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="res-unit"
                  className="mb-1 block text-xs font-medium text-stone-700"
                >
                  Pokój (przydział)
                </label>
                <select
                  id="res-unit"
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
                  }}
                  className="h-10 w-full rounded-lg border border-stone-300 bg-white px-2.5 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                >
                  <option value="">
                    Automatycznie{unitId && !unitLocked ? ` (nr ${activeUnitsForSelectedType.find((u) => u.id === unitId)?.label ?? '—'})` : ''}
                  </option>
                  {activeUnitsForSelectedType.map((u) => (
                    <option key={u.id} value={u.id}>
                      Nr {u.label} (przypnij)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="res-source"
                  className="mb-1 block text-xs font-medium text-stone-700"
                >
                  Źródło
                </label>
                <select
                  id="res-source"
                  value={source}
                  onChange={(e) => setSource(e.target.value as ReservationSource)}
                  className="h-10 w-full rounded-lg border border-stone-300 bg-white px-2.5 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                >
                  {(Object.keys(RESERVATION_SOURCE_LABELS) as ReservationSource[]).map(
                    (src) => (
                      <option key={src} value={src}>
                        {RESERVATION_SOURCE_LABELS[src]}
                      </option>
                    ),
                  )}
                </select>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="res-guest"
                  className="mb-1 block text-xs font-medium text-stone-700"
                >
                  Gość *
                </label>
                <GuestCombobox
                  id="res-guest"
                  inputRef={guestInputRef}
                  value={guestName}
                  selectedGuestId={guestId}
                  guests={guests}
                  stayCountByGuestId={stayCountByGuestId}
                  justCreatedNotice={justCreatedGuest}
                  onChangeText={(text) => {
                    if (text === '' && guestId) {
                      setGuestPhone('');
                    }
                    setGuestName(text);
                    setGuestId(undefined);
                    setJustCreatedGuest(false);
                  }}
                  onSelectGuest={(guest) => {
                    setGuestId(guest.id);
                    setGuestName(guest.name);
                    setGuestPhone(guest.phone);
                    setJustCreatedGuest(false);
                  }}
                  onCreateGuest={(name) => {
                    setNewGuestInitialQuery(name);
                    setDrawerView('new_guest');
                  }}
                />
              </div>

              <div>
                <label
                  htmlFor="res-phone"
                  className="mb-1 block text-xs font-medium text-stone-700"
                >
                  Telefon
                </label>
                <input
                  ref={phoneInputRef}
                  id="res-phone"
                  type="tel"
                  placeholder="+48 604 218 930"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  className="h-10 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 placeholder:text-stone-400 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="res-checkin"
                    className="mb-1 block text-xs font-medium text-stone-700"
                  >
                    Przyjazd
                  </label>
                  <input
                    id="res-checkin"
                    type="date"
                    disabled={datesLocked}
                    value={checkIn}
                    onChange={(e) => {
                      const nextIn = e.target.value;
                      setCheckIn(nextIn);
                      if (nextIn && checkOut && nextIn >= checkOut) {
                        setCheckOut(addDays(nextIn, 1));
                      }
                    }}
                    className={`h-10 w-full rounded-lg border px-2.5 text-sm tabular-nums focus:outline-none ${
                      datesLocked
                        ? 'cursor-not-allowed border-stone-200 bg-stone-100 text-stone-500'
                        : 'border-stone-300 text-stone-900 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15'
                    }`}
                  />
                </div>

                <div>
                  <label
                    htmlFor="res-checkout"
                    className="mb-1 block text-xs font-medium text-stone-700"
                  >
                    Wyjazd
                  </label>
                  <input
                    id="res-checkout"
                    type="date"
                    disabled={datesLocked}
                    value={checkOut}
                    min={checkIn ? addDays(checkIn, 1) : undefined}
                    onChange={(e) => setCheckOut(e.target.value)}
                    className={`h-10 w-full rounded-lg border px-2.5 text-sm tabular-nums focus:outline-none ${
                      datesLocked
                        ? 'cursor-not-allowed border-stone-200 bg-stone-100 text-stone-500'
                        : 'border-stone-300 text-stone-900 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15'
                    }`}
                  />
                </div>
              </div>
              {datesLocked && (
                <p className="text-[11px] font-medium text-amber-800">
                  Pobyt już się rozpoczął — zmiana terminu jest zablokowana.
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="res-guests"
                  className="mb-1 block text-xs font-medium text-stone-700"
                >
                  Osoby
                </label>
                <input
                  id="res-guests"
                  type="number"
                  min={1}
                  max={12}
                  value={guestsCount}
                  onChange={(e) => {
                    const nextGuests = Math.max(1, Number(e.target.value) || 1);
                    setGuestsCount(nextGuests);
                    if (!isEdit && !roomTypeManual) {
                      const suggested = suggestRoomType(
                        nextGuests,
                        checkIn,
                        checkOut,
                        roomTypes,
                        existingReservations,
                        units,
                      );
                      if (suggested && suggested.id !== roomTypeId) {
                        setRoomTypeId(suggested.id);
                        setUnitId(null);
                        setUnitLocked(false);
                      }
                    }
                  }}
                  className="h-10 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>

              <div>
                <label
                  htmlFor="res-status"
                  className="mb-1 block text-xs font-medium text-stone-700"
                >
                  Status
                </label>
                <StatusSelect
                  id="res-status"
                  value={status}
                  onChange={setStatus}
                  disabledReasons={getDisabledReservationStatuses(
                    activeDraft?.reservation?.finance?.paymentStatus ?? 'unpaid',
                  )}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="res-notes"
                className="mb-1 block text-xs font-medium text-stone-700"
              >
                Uwagi
              </label>
              <textarea
                id="res-notes"
                rows={2}
                placeholder="Łóżeczko, faktura VAT, godzina przyjazdu..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full resize-none rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
              />
            </div>

            {/* Podsumowanie */}
            <div className="flex items-center justify-between border-t border-stone-100 pt-3 text-sm tabular-nums">
              <span className="text-stone-500">
                Pobyt:{' '}
                <strong className="font-medium text-stone-900">
                  {nights > 0 ? formatNightsPl(nights) : '—'}
                </strong>
              </span>
              <span className="text-stone-500">
                Razem:{' '}
                <strong className="font-semibold text-stone-900">
                  {totalPrice > 0 ? formatCurrencyPl(totalPrice) : '—'}
                </strong>
              </span>
            </div>
          </div>

          {/* Przypięta belka akcji na dole panelu */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-stone-200 bg-stone-50/70 px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:py-3.5">
            <div>
              {isEdit && editingId && !confirmDelete && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-red-700 transition hover:bg-red-50 sm:h-9"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Usuń
                </button>
              )}

              {isEdit && editingId && confirmDelete && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onDelete(editingId)}
                    className="h-10 rounded-lg bg-red-600 px-3 text-xs font-medium text-white transition hover:bg-red-700 sm:h-9"
                  >
                    Potwierdź usunięcie
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="h-10 rounded-lg px-2.5 text-xs font-medium text-stone-600 hover:bg-stone-200/70 sm:h-9"
                  >
                    Anuluj
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-10 rounded-lg border border-stone-200 bg-white px-4 text-sm font-medium text-stone-700 transition hover:bg-stone-50 sm:h-9"
              >
                Anuluj
              </button>
              {(!isEdit || hasChanges) && (
                <button
                  type="submit"
                  disabled={validation.conflict !== null || nights < 1}
                  className="h-10 rounded-lg bg-emerald-700 px-4 text-sm font-medium text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-stone-300 sm:h-9"
                >
                  {isEdit ? 'Zapisz' : 'Dodaj rezerwację'}
                </button>
              )}
            </div>
          </div>
        </form>
          </>
        )}
      </div>
    </>
  );
}
