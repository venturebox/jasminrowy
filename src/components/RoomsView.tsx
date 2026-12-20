import {
  Ban,
  ChevronLeft,
  ChevronRight,
  Lock,
  LockOpen,
  X,
} from 'lucide-react';
import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  formatUnitName,
  RESERVATION_STATUS_META,
  type CustomAmenity,
  type Reservation,
  type RoomBlock,
  type RoomBlockType,
  type RoomType,
  type Unit,
} from '../types/schedule';
import {
  diffDays,
  formatDatePl,
  formatDayShort,
  formatMonthYear,
  formatNightsPl,
  getDateRange,
  getDayOfMonth,
  getDaysInMonth,
  getFirstOfMonthIso,
  getYearMonth,
  isWeekend,
  todayIso,
} from '../utils/dateUtils';
import { calculateMonthlyOccupancy } from '../utils/occupancy';
import type { RoomTypeGroup } from '../utils/roomGrouping';

interface RoomsViewProps {
  roomTypeGroups: RoomTypeGroup[];
  selectedGroupKey: string;
  units: Unit[];
  reservations: Reservation[];
  roomBlocks: RoomBlock[];
  customAmenities: CustomAmenity[];
  activeMonthIso: string;
  onShiftMonth: (deltaMonths: number) => void;
  onSetRoomBlockRange: (
    unitId: string,
    roomTypeId: string,
    startIso: string,
    endIsoInclusive: string,
    blockType: RoomBlockType | null,
    reason?: string,
  ) => void;
  onEditRoomType: (roomType: RoomType) => void;
  onOpenGallery: () => void;
}

interface BlockDragState {
  unitId: string;
  roomTypeId: string;
  anchorIso: string;
  currentIso: string;
}

interface BlockEditTarget {
  unit: Unit;
  roomType: RoomType;
  startIso: string;
  endIso: string;
}

function useIsCompactViewport(): boolean {
  const [compact, setCompact] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setCompact(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  return compact;
}

export function RoomsView({
  roomTypeGroups,
  selectedGroupKey,
  units,
  reservations,
  roomBlocks,
  activeMonthIso,
  onShiftMonth,
  onSetRoomBlockRange,
  onEditRoomType,
}: RoomsViewProps) {
  const isCompact = useIsCompactViewport();
  const dayWidth = isCompact ? 48 : 54;
  const roomColWidth = isCompact ? 148 : 244;

  const today = todayIso();
  const { year: activeYear, month: activeMonth } = useMemo(
    () => getYearMonth(activeMonthIso),
    [activeMonthIso],
  );
  const activeMonthLabel = useMemo(
    () => formatMonthYear(activeMonthIso),
    [activeMonthIso],
  );

  const dates = useMemo(() => {
    const first = getFirstOfMonthIso(activeYear, activeMonth);
    const count = getDaysInMonth(activeYear, activeMonth);
    return getDateRange(first, count);
  }, [activeYear, activeMonth]);

  const timelineWidth = dates.length * dayWidth;

  const visibleGroups = useMemo(
    () =>
      selectedGroupKey === 'all'
        ? roomTypeGroups
        : roomTypeGroups.filter((g) => g.key === selectedGroupKey),
    [roomTypeGroups, selectedGroupKey],
  );

  const unitsByType = useMemo(() => {
    const map = new Map<string, Unit[]>();
    for (const unit of units) {
      const list = map.get(unit.roomTypeId) ?? [];
      list.push(unit);
      map.set(unit.roomTypeId, list);
    }
    return map;
  }, [units]);

  const reservationsByUnit = useMemo(() => {
    const map = new Map<string, Reservation[]>();
    for (const res of reservations) {
      if (!res.unitId) continue;
      const list = map.get(res.unitId) ?? [];
      list.push(res);
      map.set(res.unitId, list);
    }
    return map;
  }, [reservations]);

  const blockByUnitAndDate = useMemo(() => {
    const map = new Map<string, RoomBlock>();
    for (const block of roomBlocks) {
      map.set(`${block.unitId}::${block.date}`, block);
    }
    return map;
  }, [roomBlocks]);

  const unitInfoById = useMemo(() => {
    const map = new Map<string, { unit: Unit; roomType: RoomType }>();
    for (const g of roomTypeGroups) {
      for (const rt of g.roomTypes) {
        for (const unit of unitsByType.get(rt.id) ?? []) {
          map.set(unit.id, { unit, roomType: rt });
        }
      }
    }
    return map;
  }, [roomTypeGroups, unitsByType]);

  const [dragState, setDragState] = useState<BlockDragState | null>(null);
  const dragRef = useRef<BlockDragState | null>(null);
  const lastPointerTypeRef = useRef<string>('mouse');

  const [editTarget, setEditTarget] = useState<BlockEditTarget | null>(null);
  const [selectedAction, setSelectedAction] = useState<RoomBlockType | 'unblock'>('checkin_closed');
  const [reasonInput, setReasonInput] = useState('');

  useEffect(() => {
    dragRef.current = dragState;
  }, [dragState]);

  const openEditorForRange = (
    unit: Unit,
    roomType: RoomType,
    aIso: string,
    bIso: string,
  ) => {
    const startIso = aIso <= bIso ? aIso : bIso;
    const endIso = aIso <= bIso ? bIso : aIso;
    const existing = blockByUnitAndDate.get(`${unit.id}::${startIso}`);
    setEditTarget({ unit, roomType, startIso, endIso });
    if (existing) {
      setSelectedAction(existing.blockType);
      setReasonInput(existing.reason ?? '');
    } else {
      setSelectedAction('checkin_closed');
      setReasonInput('');
    }
  };

  useEffect(() => {
    if (!dragState) return;

    const handlePointerUp = () => {
      const active = dragRef.current;
      dragRef.current = null;
      setDragState(null);
      if (!active) return;
      const info = unitInfoById.get(active.unitId);
      if (!info) return;
      openEditorForRange(info.unit, info.roomType, active.anchorIso, active.currentIso);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dragRef.current = null;
        setDragState(null);
      }
    };

    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [dragState, unitInfoById]);

  const handleSaveBlock = (e: FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    onSetRoomBlockRange(
      editTarget.unit.id,
      editTarget.roomType.id,
      editTarget.startIso,
      editTarget.endIso,
      selectedAction === 'unblock' ? null : selectedAction,
      reasonInput,
    );
    setEditTarget(null);
  };

  const dragMin = dragState
    ? dragState.anchorIso <= dragState.currentIso
      ? dragState.anchorIso
      : dragState.currentIso
    : null;
  const dragMax = dragState
    ? dragState.anchorIso <= dragState.currentIso
      ? dragState.currentIso
      : dragState.anchorIso
    : null;

  const editNights = editTarget ? diffDays(editTarget.startIso, editTarget.endIso) + 1 : 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-stone-50">
      {/* Pasek narzędziowy miesiąca i legenda */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-white px-4 py-2.5 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-stone-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => onShiftMonth(-1)}
              title="Poprzedni miesiąc"
              aria-label="Poprzedni miesiąc"
              className="grid h-7 w-7 place-items-center rounded-md text-stone-600 transition hover:bg-stone-100 hover:text-stone-900"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onShiftMonth(0)}
              className="h-7 rounded-md px-2.5 text-xs font-medium text-stone-700 transition hover:bg-stone-100 hover:text-stone-900"
            >
              Dzisiaj
            </button>
            <button
              type="button"
              onClick={() => onShiftMonth(1)}
              title="Następny miesiąc"
              aria-label="Następny miesiąc"
              className="grid h-7 w-7 place-items-center rounded-md text-stone-600 transition hover:bg-stone-100 hover:text-stone-900"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <span className="text-sm font-semibold capitalize text-stone-900">
            {activeMonthLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-stone-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" />
            Zajęty
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs border border-amber-400 bg-amber-100" />
            Blokada meldunku
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs border border-rose-400 bg-rose-100" />
            Pokój zamknięty
          </span>
          <span className="hidden text-stone-400 md:inline">
            · Kliknij lub przeciągnij po dniach, aby zablokować/odblokować
          </span>
        </div>
      </div>

      {/* Siatka pokoi (identyczny układ jak Cennik (dni)) */}
      <div className="schedule-scroll relative flex-1 overflow-auto pb-28 sm:pb-6">
        <div
          className="relative min-w-max bg-white"
          style={{ width: roomColWidth + timelineWidth }}
        >
          {/* Sticky nagłówek dni miesiąca */}
          <div className="sticky top-0 z-30 flex border-b border-stone-200 bg-stone-50">
            <div
              style={{ width: roomColWidth }}
              className="sticky left-0 z-40 flex shrink-0 items-center justify-between border-r border-stone-200 bg-stone-50 px-3 py-2 sm:px-4"
            >
              <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                Pokój / obłożenie
              </span>
            </div>

            <div className="flex">
              {dates.map((dateIso) => {
                const isTodayCell = dateIso === today;
                const weekend = isWeekend(dateIso);
                return (
                  <div
                    key={dateIso}
                    style={{ width: dayWidth }}
                    className={`flex shrink-0 flex-col items-center justify-center border-r border-stone-200 py-1.5 text-center ${
                      isTodayCell
                        ? 'bg-emerald-50 text-emerald-900'
                        : weekend
                          ? 'bg-stone-100/80 text-stone-600'
                          : 'bg-stone-50 text-stone-600'
                    }`}
                  >
                    <span className="text-[10px] font-medium uppercase tracking-wide">
                      {formatDayShort(dateIso)}
                    </span>
                    <span
                      className={`mt-0.5 grid h-5 w-5 place-items-center rounded-full text-xs tabular-nums ${
                        isTodayCell
                          ? 'bg-emerald-700 font-bold text-white'
                          : 'font-semibold text-stone-900'
                      }`}
                    >
                      {getDayOfMonth(dateIso)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Wiersze grup i pojedynczych pokoi */}
          {visibleGroups.map((group) => {
            const groupUnits = group.roomTypes.flatMap((rt) =>
              (unitsByType.get(rt.id) ?? []).map((unit) => ({ roomType: rt, unit })),
            );

            return (
              <Fragment key={group.key}>
                {/* Nagłówek grupy */}
                <div className="flex border-b border-stone-200 bg-stone-100/70">
                  <div
                    style={{ width: roomColWidth }}
                    className="sticky left-0 z-20 flex shrink-0 items-center justify-between gap-2 border-r border-stone-200 bg-stone-100/95 px-3 py-1.5 sm:px-4"
                  >
                    <span className="truncate text-[11px] font-semibold uppercase tracking-wider text-stone-700">
                      {group.label}
                    </span>
                    <div className="flex items-center gap-1">
                      {group.roomTypes.map((rt) => (
                        <button
                          key={rt.id}
                          type="button"
                          onClick={() => onEditRoomType(rt)}
                          className="rounded border border-stone-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-stone-600 transition hover:border-amber-500 hover:text-stone-900"
                        >
                          Edytuj
                        </button>
                      ))}
                    </div>
                  </div>
                  <div style={{ width: timelineWidth }} className="h-7 shrink-0" />
                </div>

                {/* Wiersze jednostek fizycznych */}
                {groupUnits.map(({ roomType, unit }) => {
                  const unitRes = reservationsByUnit.get(unit.id) ?? [];
                  const occupancy = calculateMonthlyOccupancy(
                    unitRes,
                    unit.active ? 1 : 0,
                    activeYear,
                    activeMonth,
                  );

                  const occBadgeClass =
                    occupancy.percent >= 70
                      ? 'bg-emerald-100 text-emerald-900'
                      : occupancy.percent > 0
                        ? 'bg-amber-100 text-amber-900'
                        : 'bg-stone-100 text-stone-600';

                  return (
                    <div
                      key={unit.id}
                      className="flex border-b border-stone-200 transition-colors hover:bg-stone-50/40"
                    >
                      <div
                        style={{ width: roomColWidth }}
                        className="sticky left-0 z-20 flex shrink-0 items-center justify-between gap-2 border-r border-stone-200 bg-white px-3 py-2 sm:px-4"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-stone-900">
                            {formatUnitName(unit.label, roomType.category)}
                          </div>
                          <div className="truncate text-[10px] text-stone-500">
                            {unit.floor} · {occupancy.bookedNights}/{occupancy.daysInMonth} nocy
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${occBadgeClass}`}
                        >
                          {occupancy.percent}%
                        </span>
                      </div>

                      <div className="flex select-none">
                        {dates.map((dateIso) => {
                          const reservation = unitRes.find(
                            (r) => r.checkIn <= dateIso && r.checkOut > dateIso,
                          );
                          const block = blockByUnitAndDate.get(`${unit.id}::${dateIso}`);
                          const weekend = isWeekend(dateIso);
                          const isTodayCell = dateIso === today;

                          const inDrag =
                            dragState?.unitId === unit.id &&
                            dragMin !== null &&
                            dragMax !== null &&
                            dateIso >= dragMin &&
                            dateIso <= dragMax;

                          let cellClass = weekend ? 'bg-stone-50/70' : 'bg-white';
                          if (isTodayCell) cellClass = 'bg-emerald-50/40';
                          if (reservation) {
                            cellClass =
                              reservation.status === 'deposit'
                                ? 'bg-amber-50'
                                : reservation.status === 'pending'
                                  ? 'bg-stone-100'
                                  : 'bg-emerald-50';
                          }
                          if (block) {
                            cellClass =
                              block.blockType === 'closed' ? 'bg-rose-50' : 'bg-amber-50/90';
                          }
                          if (inDrag) {
                            cellClass = 'bg-emerald-100 ring-1 ring-inset ring-emerald-700';
                          }

                          const titleParts: string[] = [formatDatePl(dateIso)];
                          if (reservation) {
                            titleParts.push(
                              `${RESERVATION_STATUS_META[reservation.status].shortLabel}: ${reservation.guestName}`,
                            );
                          }
                          if (block) {
                            titleParts.push(
                              block.blockType === 'closed'
                                ? 'Pokój zamknięty'
                                : 'Blokada meldunku',
                            );
                            if (block.reason) titleParts.push(block.reason);
                          }

                          return (
                            <button
                              key={dateIso}
                              type="button"
                              style={{ width: dayWidth }}
                              title={titleParts.join(' · ')}
                              onPointerDown={(e) => {
                                if (e.button !== 0) return;
                                lastPointerTypeRef.current = e.pointerType;
                                if (e.pointerType !== 'mouse') return;
                                setDragState({
                                  unitId: unit.id,
                                  roomTypeId: roomType.id,
                                  anchorIso: dateIso,
                                  currentIso: dateIso,
                                });
                              }}
                              onPointerEnter={() => {
                                if (!dragRef.current || dragRef.current.unitId !== unit.id) {
                                  return;
                                }
                                setDragState((prev) =>
                                  prev ? { ...prev, currentIso: dateIso } : null,
                                );
                              }}
                              onClick={() => {
                                if (lastPointerTypeRef.current === 'mouse') return;
                                openEditorForRange(unit, roomType, dateIso, dateIso);
                              }}
                              className={`flex h-12 shrink-0 flex-col items-center justify-center border-r border-stone-200 px-1 text-center transition hover:brightness-95 ${cellClass}`}
                            >
                              {block ? (
                                <span
                                  className={`inline-flex flex-col items-center gap-0.5 text-[9px] font-bold leading-none ${
                                    block.blockType === 'closed'
                                      ? 'text-rose-700'
                                      : 'text-amber-800'
                                  }`}
                                >
                                  {block.blockType === 'closed' ? (
                                    <Ban className="h-3 w-3" />
                                  ) : (
                                    <Lock className="h-3 w-3" />
                                  )}
                                  {block.blockType === 'closed' ? 'Zamk.' : 'Meld.'}
                                </span>
                              ) : reservation ? (
                                <span
                                  className={`inline-flex items-center gap-1 rounded px-1 py-0.5 text-[9px] font-semibold leading-none ${
                                    reservation.status === 'deposit'
                                      ? 'bg-amber-200/80 text-amber-950'
                                      : reservation.status === 'pending'
                                        ? 'bg-stone-200 text-stone-800'
                                        : 'bg-emerald-600 text-white'
                                  }`}
                                >
                                  Zaj.
                                </span>
                              ) : (
                                <span className="text-[10px] text-stone-300">·</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </Fragment>
            );
          })}
        </div>
      </div>

      {/* Modal edycji blokady zakresu dni */}
      {editTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="block-modal-title"
        >
          <form
            onSubmit={handleSaveBlock}
            className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">
                  Blokada dostępności pokoju
                </p>
                <h3 id="block-modal-title" className="mt-0.5 text-lg font-bold text-stone-900">
                  {formatUnitName(editTarget.unit.label, editTarget.roomType.category)}
                </h3>
                <p className="mt-0.5 text-xs text-stone-500">
                  {formatDatePl(editTarget.startIso)}
                  {editNights > 1 ? ` – ${formatDatePl(editTarget.endIso)}` : ''} (
                  {formatNightsPl(editNights)})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                aria-label="Zamknij"
                className="grid h-8 w-8 place-items-center rounded-full text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2">
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-xs transition ${
                  selectedAction === 'checkin_closed'
                    ? 'border-amber-500 bg-amber-50/70 text-stone-900'
                    : 'border-stone-200 hover:border-stone-300'
                }`}
              >
                <input
                  type="radio"
                  name="blockAction"
                  checked={selectedAction === 'checkin_closed'}
                  onChange={() => setSelectedAction('checkin_closed')}
                  className="mt-0.5 accent-amber-600"
                />
                <div>
                  <div className="flex items-center gap-1.5 font-semibold text-stone-900">
                    <Lock className="h-3.5 w-3.5 text-amber-700" />
                    Zablokuj meldunek w te dni
                  </div>
                  <p className="mt-0.5 text-[11px] text-stone-600">
                    Goście nie rozpoczną nowego pobytu w wybranym dniu, ale wcześniejsze
                    rezerwacje mogą przez niego przechodzić.
                  </p>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-xs transition ${
                  selectedAction === 'closed'
                    ? 'border-rose-500 bg-rose-50/70 text-stone-900'
                    : 'border-stone-200 hover:border-stone-300'
                }`}
              >
                <input
                  type="radio"
                  name="blockAction"
                  checked={selectedAction === 'closed'}
                  onChange={() => setSelectedAction('closed')}
                  className="mt-0.5 accent-rose-600"
                />
                <div>
                  <div className="flex items-center gap-1.5 font-semibold text-stone-900">
                    <Ban className="h-3.5 w-3.5 text-rose-700" />
                    Zablokuj pokój całkowicie
                  </div>
                  <p className="mt-0.5 text-[11px] text-stone-600">
                    Pokój będzie całkowicie wyłączony ze sprzedaży w tych dniach (np. remont).
                  </p>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-xs transition ${
                  selectedAction === 'unblock'
                    ? 'border-emerald-600 bg-emerald-50/70 text-stone-900'
                    : 'border-stone-200 hover:border-stone-300'
                }`}
              >
                <input
                  type="radio"
                  name="blockAction"
                  checked={selectedAction === 'unblock'}
                  onChange={() => setSelectedAction('unblock')}
                  className="mt-0.5 accent-emerald-700"
                />
                <div>
                  <div className="flex items-center gap-1.5 font-semibold text-stone-900">
                    <LockOpen className="h-3.5 w-3.5 text-emerald-700" />
                    Odblokuj wybrane dni
                  </div>
                  <p className="mt-0.5 text-[11px] text-stone-600">
                    Usuwa blokadę meldunku i przywraca normalną sprzedaż pokoju.
                  </p>
                </div>
              </label>
            </div>

            {selectedAction !== 'unblock' && (
              <label className="mt-3 block text-xs font-medium text-stone-700">
                Powód (opcjonalnie)
                <input
                  type="text"
                  value={reasonInput}
                  onChange={(e) => setReasonInput(e.target.value)}
                  placeholder="Np. Brak przyjazdów, prace serwisowe..."
                  className="mt-1 h-9 w-full rounded-lg border border-stone-300 px-3 text-xs text-stone-900 focus:border-emerald-700 focus:outline-none"
                />
              </label>
            )}

            <div className="mt-5 flex items-center justify-end gap-2 border-t border-stone-100 pt-3">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="h-9 rounded-lg border border-stone-200 px-3.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
              >
                Anuluj
              </button>
              <button
                type="submit"
                className="h-9 rounded-lg bg-emerald-800 px-4 text-xs font-semibold text-white hover:bg-emerald-900"
              >
                Zapisz
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
