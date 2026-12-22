import {
  Ban,
  ChevronLeft,
  ChevronRight,
  Lock,
  LockOpen,
  RotateCcw,
  TrendingUp,
  X,
} from 'lucide-react';
import { PriceVsBaseStrip } from './PriceVsBaseStrip';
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
  RESERVATION_SOURCE_LABELS,
  RESERVATION_SOURCE_SHORT_LABELS,
  RESERVATION_STATUS_META,
  type CustomAmenity,
  type DailyRatesMap,
  type Reservation,
  type ReservationSource,
  type RoomBlock,
  type RoomBlockType,
  type RoomType,
  type Unit,
} from '../types/schedule';
import {
  diffDays,
  formatCurrencyPl,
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
import {
  calculateMonthlyOccupancy,
  countBlockedNightsInMonth,
} from '../utils/occupancy';
import { getNightPrice } from '../utils/pricing';
import type { RoomTypeGroup } from '../utils/roomGrouping';

interface RoomsViewProps {
  roomTypeGroups: RoomTypeGroup[];
  selectedGroupKey: string;
  units: Unit[];
  reservations: Reservation[];
  roomBlocks: RoomBlock[];
  dailyRates: DailyRatesMap;
  customAmenities: CustomAmenity[];
  activeMonthIso: string;
  onShiftMonth: (deltaMonths: number) => void;
  onSetRateRange: (
    roomTypeId: string,
    startIso: string,
    endIsoInclusive: string,
    price: number | null,
  ) => void;
  onSetRoomBlockRange: (
    unitId: string,
    roomTypeId: string,
    startIso: string,
    endIsoInclusive: string,
    blockType: RoomBlockType | null,
    reason?: string,
    allowedSource?: ReservationSource | null,
  ) => void;
  onEditRoomType: (roomType: RoomType) => void;
  onOpenGallery: () => void;
}

type DragState =
  | {
      kind: 'rate';
      roomTypeId: string;
      anchorIso: string;
      currentIso: string;
    }
  | {
      kind: 'block';
      unitId: string;
      roomTypeId: string;
      anchorIso: string;
      currentIso: string;
    }
  | {
      kind: 'fill';
      anchorUnitId: string;
      currentUnitId: string;
      roomTypeId: string;
      anchorIso: string;
      currentIso: string;
      sourceBlock: {
        blockType: RoomBlockType | null;
        allowedSource: ReservationSource | null;
        reason?: string;
      };
    };

function renderBlockBadge(
  blockType: RoomBlockType | null,
  allowedSource: ReservationSource | null | undefined,
  muted = false,
) {
  const opacityClass = muted ? 'opacity-75' : '';
  if (blockType) {
    return (
      <span
        className={`inline-flex flex-col items-center gap-0.5 text-[9px] font-bold leading-none ${opacityClass} ${
          blockType === 'closed' ? 'text-rose-700' : 'text-amber-800'
        }`}
      >
        {blockType === 'closed' ? (
          <Ban className="h-3 w-3" />
        ) : (
          <Lock className="h-3 w-3" />
        )}
        {blockType === 'closed'
          ? 'Zamk.'
          : allowedSource
            ? `M·${RESERVATION_SOURCE_SHORT_LABELS[allowedSource]}`
            : 'Meld.'}
      </span>
    );
  }
  if (allowedSource) {
    return (
      <span
        className={`inline-flex items-center rounded bg-sky-100 px-1 py-0.5 text-[9px] font-bold leading-none text-sky-800 ${opacityClass}`}
      >
        {RESERVATION_SOURCE_SHORT_LABELS[allowedSource]}
      </span>
    );
  }
  return null;
}

type DrawerTarget =
  | {
      kind: 'rate';
      roomType: RoomType;
      startIso: string;
      endIso: string;
    }
  | {
      kind: 'block';
      unit: Unit;
      roomType: RoomType;
      startIso: string;
      endIso: string;
    };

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
  dailyRates,
  activeMonthIso,
  onShiftMonth,
  onSetRateRange,
  onSetRoomBlockRange,
  onEditRoomType,
}: RoomsViewProps) {
  const isCompact = useIsCompactViewport();
  const [showPriceChart, setShowPriceChart] = useState(true);
  const dayWidth = isCompact ? 48 : 54;
  const roomColWidth = isCompact ? 152 : 248;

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

  const { blockByUnitAndDate, blocksByUnit } = useMemo(() => {
    const byCell = new Map<string, RoomBlock>();
    const byUnit = new Map<string, RoomBlock[]>();
    for (const block of roomBlocks) {
      byCell.set(`${block.unitId}::${block.date}`, block);
      const list = byUnit.get(block.unitId) ?? [];
      list.push(block);
      byUnit.set(block.unitId, list);
    }
    return { blockByUnitAndDate: byCell, blocksByUnit: byUnit };
  }, [roomBlocks]);

  const roomTypeById = useMemo(() => {
    const map = new Map<string, RoomType>();
    for (const g of roomTypeGroups) {
      for (const rt of g.roomTypes) map.set(rt.id, rt);
    }
    return map;
  }, [roomTypeGroups]);

  const orderedVisibleUnits = useMemo(() => {
    const list: Array<{ unit: Unit; roomType: RoomType }> = [];
    for (const g of visibleGroups) {
      for (const rt of g.roomTypes) {
        for (const unit of unitsByType.get(rt.id) ?? []) {
          list.push({ unit, roomType: rt });
        }
      }
    }
    return list;
  }, [visibleGroups, unitsByType]);

  const unitIndexById = useMemo(() => {
    const map = new Map<string, number>();
    orderedVisibleUnits.forEach(({ unit }, idx) => map.set(unit.id, idx));
    return map;
  }, [orderedVisibleUnits]);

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

  const [dragState, setDragState] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const lastPointerTypeRef = useRef<string>('mouse');

  const [drawerTarget, setDrawerTarget] = useState<DrawerTarget | null>(null);
  const [lastDrawerTarget, setLastDrawerTarget] = useState<DrawerTarget | null>(null);
  const isDrawerOpen = drawerTarget !== null;
  const activeDrawer = drawerTarget ?? lastDrawerTarget;

  // Pola edycji ceny
  const [priceInput, setPriceInput] = useState('');
  const [initialPrice, setInitialPrice] = useState('');
  const [resetPriceToBase, setResetPriceToBase] = useState(false);
  const priceInputRef = useRef<HTMLInputElement>(null);

  // Pola edycji blokady ('closed' | 'checkin_closed' | null) i źródła rezerwacji
  const [blockMode, setBlockMode] = useState<RoomBlockType | null>(null);
  const [allowedSourceMode, setAllowedSourceMode] = useState<ReservationSource | null>(null);

  useEffect(() => {
    dragRef.current = dragState;
  }, [dragState]);

  useEffect(() => {
    if (drawerTarget) setLastDrawerTarget(drawerTarget);
  }, [drawerTarget]);

  const openRateDrawer = (roomType: RoomType, aIso: string, bIso: string) => {
    const startIso = aIso <= bIso ? aIso : bIso;
    const endIso = aIso <= bIso ? bIso : aIso;
    const current = getNightPrice(roomType, startIso, dailyRates);
    setDrawerTarget({ kind: 'rate', roomType, startIso, endIso });
    setPriceInput(String(current.price));
    setTimeout(() => priceInputRef.current?.select(), 60);
  };

  const openBlockDrawer = (
    unit: Unit,
    roomType: RoomType,
    aIso: string,
    bIso: string,
  ) => {
    const startIso = aIso <= bIso ? aIso : bIso;
    const endIso = aIso <= bIso ? bIso : aIso;
    const existing = blockByUnitAndDate.get(`${unit.id}::${startIso}`);
    const currentRate = getNightPrice(roomType, startIso, dailyRates);
    setDrawerTarget({ kind: 'block', unit, roomType, startIso, endIso });
    setPriceInput(String(currentRate.price));
    setInitialPrice(String(currentRate.price));
    setResetPriceToBase(false);
    setBlockMode(existing?.blockType ?? null);
    setAllowedSourceMode(existing?.allowedSource ?? null);
  };

  const isDragging = dragState !== null;

  useEffect(() => {
    if (!isDragging) return;

    const handlePointerUp = () => {
      const active = dragRef.current;
      dragRef.current = null;
      setDragState(null);
      if (!active) return;

      if (active.kind === 'rate') {
        const roomType = roomTypeById.get(active.roomTypeId);
        if (roomType) openRateDrawer(roomType, active.anchorIso, active.currentIso);
      } else if (active.kind === 'fill') {
        const hasMoved =
          active.anchorUnitId !== active.currentUnitId ||
          active.anchorIso !== active.currentIso;
        if (!hasMoved) {
          const info = unitInfoById.get(active.anchorUnitId);
          if (info) openBlockDrawer(info.unit, info.roomType, active.anchorIso, active.anchorIso);
          return;
        }
        const fromIso = active.anchorIso <= active.currentIso ? active.anchorIso : active.currentIso;
        const toIso = active.anchorIso <= active.currentIso ? active.currentIso : active.anchorIso;
        const idxA = unitIndexById.get(active.anchorUnitId);
        const idxB = unitIndexById.get(active.currentUnitId);
        if (idxA === undefined || idxB === undefined) return;
        const minIdx = Math.min(idxA, idxB);
        const maxIdx = Math.max(idxA, idxB);
        for (let i = minIdx; i <= maxIdx; i++) {
          const target = orderedVisibleUnits[i];
          if (!target) continue;
          onSetRoomBlockRange(
            target.unit.id,
            target.roomType.id,
            fromIso,
            toIso,
            active.sourceBlock.blockType,
            active.sourceBlock.reason,
            active.sourceBlock.allowedSource,
          );
        }
      } else {
        const info = unitInfoById.get(active.unitId);
        if (info) openBlockDrawer(info.unit, info.roomType, active.anchorIso, active.currentIso);
      }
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
  }, [
    isDragging,
    roomTypeById,
    unitInfoById,
    unitIndexById,
    orderedVisibleUnits,
    onSetRoomBlockRange,
  ]);

  useEffect(() => {
    if (!isDrawerOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerTarget(null);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isDrawerOpen]);

  const handleSaveRate = (e: FormEvent) => {
    e.preventDefault();
    if (!drawerTarget || drawerTarget.kind !== 'rate') return;
    const parsed = Math.round(Number(priceInput));
    if (!Number.isFinite(parsed) || parsed < 1) return;
    onSetRateRange(
      drawerTarget.roomType.id,
      drawerTarget.startIso,
      drawerTarget.endIso,
      parsed,
    );
    setDrawerTarget(null);
  };

  const handleResetRateToBase = () => {
    if (!drawerTarget || drawerTarget.kind !== 'rate') return;
    onSetRateRange(
      drawerTarget.roomType.id,
      drawerTarget.startIso,
      drawerTarget.endIso,
      null,
    );
    setDrawerTarget(null);
  };

  const handleSaveBlock = (e: FormEvent) => {
    e.preventDefault();
    if (!drawerTarget || drawerTarget.kind !== 'block') return;
    onSetRoomBlockRange(
      drawerTarget.unit.id,
      drawerTarget.roomType.id,
      drawerTarget.startIso,
      drawerTarget.endIso,
      blockMode,
      undefined,
      allowedSourceMode,
    );
    if (resetPriceToBase) {
      onSetRateRange(
        drawerTarget.roomType.id,
        drawerTarget.startIso,
        drawerTarget.endIso,
        null,
      );
    } else if (priceInput !== initialPrice) {
      const parsed = Math.round(Number(priceInput));
      if (Number.isFinite(parsed) && parsed >= 1) {
        onSetRateRange(
          drawerTarget.roomType.id,
          drawerTarget.startIso,
          drawerTarget.endIso,
          parsed,
        );
      }
    }
    setDrawerTarget(null);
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

  const isFillMoved =
    dragState?.kind === 'fill' &&
    (dragState.anchorUnitId !== dragState.currentUnitId ||
      dragState.anchorIso !== dragState.currentIso);

  const fillUnitBounds = useMemo(() => {
    if (dragState?.kind !== 'fill') return null;
    const idxA = unitIndexById.get(dragState.anchorUnitId);
    const idxB = unitIndexById.get(dragState.currentUnitId);
    if (idxA === undefined || idxB === undefined) return null;
    return { min: Math.min(idxA, idxB), max: Math.max(idxA, idxB) };
  }, [dragState, unitIndexById]);

  const selectedDaysCount = activeDrawer
    ? diffDays(activeDrawer.startIso, activeDrawer.endIso) + 1
    : 0;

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
            Blokada meldunku / własna cena
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs border border-rose-400 bg-rose-100" />
            Pokój zamknięty
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs border border-sky-400 bg-sky-100" />
            Wyłączne źródło
          </span>
          <button
            type="button"
            onClick={() => setShowPriceChart((prev) => !prev)}
            aria-pressed={showPriceChart}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition ${
              showPriceChart
                ? 'border-amber-300 bg-amber-50 text-amber-900'
                : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
            }`}
          >
            <TrendingUp className="h-3 w-3" />
            Wykres cen
          </button>
          <span className="hidden text-stone-400 md:inline">
            · Kliknij lub przeciągnij po pustych dniach, aby edytować; przeciągnij istniejące ustawienie, aby je skopiować
          </span>
        </div>
      </div>

      {/* Połączona matryca: Cennik typów + Obłożenie i blokady pokoi */}
      <div
        className={`schedule-scroll relative flex-1 overflow-auto pb-28 sm:pb-6 ${
          dragState ? 'select-none' : ''
        } ${dragState?.kind === 'fill' && isFillMoved ? 'cursor-copy' : ''}`}
      >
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
                Pokoje i ceny (zł / noc)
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

          {/* Sekcje grup -> wiersz cenowy typu -> wiersze fizycznych pokoi */}
          {visibleGroups.map((group) => (
            <Fragment key={group.key}>
              {group.roomTypes.map((roomType) => {
                const typeUnits = unitsByType.get(roomType.id) ?? [];

                return (
                  <Fragment key={roomType.id}>
                    {showPriceChart && (
                      <PriceVsBaseStrip
                        roomType={roomType}
                        dates={dates}
                        dailyRates={dailyRates}
                        dayWidth={dayWidth}
                        roomColWidth={roomColWidth}
                        today={today}
                      />
                    )}
                    {/* Wiersz typu pokoju = CENNIK DZIENNY */}
                    <div className="flex border-b border-stone-200 bg-stone-100/80">
                      <div
                        style={{ width: roomColWidth }}
                        className="sticky left-0 z-20 flex shrink-0 items-center justify-between gap-2 border-r border-stone-200 bg-stone-100/95 px-3 py-2 sm:px-4"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-stone-900">
                            {roomType.name}
                          </div>
                          <div className="truncate text-[10px] text-stone-500 tabular-nums">
                            Baza: {formatCurrencyPl(roomType.pricePerNight)} · {typeUnits.length} szt.
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onEditRoomType(roomType)}
                          className="shrink-0 rounded border border-stone-300 bg-white px-2 py-0.5 text-[10px] font-medium text-stone-700 transition hover:border-amber-500 hover:text-stone-900"
                        >
                          Edytuj
                        </button>
                      </div>

                      <div className="flex select-none">
                        {dates.map((dateIso) => {
                          const { price, isOverride } = getNightPrice(
                            roomType,
                            dateIso,
                            dailyRates,
                          );
                          const inDrag =
                            dragState?.kind === 'rate' &&
                            dragState.roomTypeId === roomType.id &&
                            dragMin !== null &&
                            dragMax !== null &&
                            dateIso >= dragMin &&
                            dateIso <= dragMax;

                          return (
                            <button
                              key={dateIso}
                              type="button"
                              style={{ width: dayWidth }}
                              title={`${roomType.name} · ${formatDatePl(dateIso)} · ${price} zł/noc (${isOverride ? 'cena niestandardowa' : 'cena bazowa'})`}
                              onPointerDown={(e) => {
                                if (e.button !== 0) return;
                                lastPointerTypeRef.current = e.pointerType;
                                if (e.pointerType !== 'mouse') return;
                                setDragState({
                                  kind: 'rate',
                                  roomTypeId: roomType.id,
                                  anchorIso: dateIso,
                                  currentIso: dateIso,
                                });
                              }}
                              onPointerEnter={() => {
                                if (
                                  !dragRef.current ||
                                  dragRef.current.kind !== 'rate' ||
                                  dragRef.current.roomTypeId !== roomType.id
                                ) {
                                  return;
                                }
                                setDragState((prev) =>
                                  prev ? { ...prev, currentIso: dateIso } : null,
                                );
                              }}
                              onClick={() => {
                                if (lastPointerTypeRef.current === 'mouse') return;
                                openRateDrawer(roomType, dateIso, dateIso);
                              }}
                              className={`flex h-11 shrink-0 flex-col items-center justify-center border-r border-stone-200 px-0.5 text-center transition hover:brightness-95 ${
                                inDrag
                                  ? 'bg-emerald-100 ring-1 ring-inset ring-emerald-700'
                                  : isOverride
                                    ? 'bg-amber-50/90 text-amber-900'
                                    : 'bg-stone-50/70 text-stone-700'
                              }`}
                            >
                              <span
                                className={`text-[11px] font-semibold tabular-nums leading-none ${
                                  isOverride ? 'text-amber-900' : 'text-stone-700'
                                }`}
                              >
                                {price}
                              </span>
                              <span className="mt-0.5 text-[9px] text-stone-400">zł</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Wiersze fizycznych pokoi = OBŁOŻENIE I BLOKADY */}
                    {typeUnits.map((unit) => {
                      const unitRes = reservationsByUnit.get(unit.id) ?? [];
                      const unitBlocks = blocksByUnit.get(unit.id) ?? [];
                      const occupancy = calculateMonthlyOccupancy(
                        unitRes,
                        unit.active ? 1 : 0,
                        activeYear,
                        activeMonth,
                        unitBlocks,
                      );
                      const blockedCount = unit.active
                        ? countBlockedNightsInMonth(
                            unitBlocks,
                            activeYear,
                            activeMonth,
                            unitRes,
                          )
                        : 0;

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
                                {occupancy.bookedNights}/{occupancy.totalCapacityNights} nocy
                                {blockedCount > 0 ? ` · ${blockedCount} zabl.` : ''}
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
                              const hasBlockSetting = Boolean(
                                block && (block.blockType !== null || block.allowedSource !== null),
                              );
                              const weekend = isWeekend(dateIso);
                              const isTodayCell = dateIso === today;
                              const unitIdx = unitIndexById.get(unit.id);

                              const inDrag =
                                dragState?.kind === 'block' &&
                                dragState.unitId === unit.id &&
                                dragMin !== null &&
                                dragMax !== null &&
                                dateIso >= dragMin &&
                                dateIso <= dragMax;

                              const inFillDrag =
                                dragState?.kind === 'fill' &&
                                fillUnitBounds !== null &&
                                unitIdx !== undefined &&
                                unitIdx >= fillUnitBounds.min &&
                                unitIdx <= fillUnitBounds.max &&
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
                                  block.blockType === 'closed'
                                    ? 'bg-rose-50'
                                    : block.blockType === 'checkin_closed'
                                      ? 'bg-amber-50/90'
                                      : 'bg-sky-50/90';
                              }
                              if (inDrag) {
                                cellClass =
                                  'bg-emerald-100 ring-1 ring-inset ring-emerald-700';
                              }
                              if (inFillDrag && dragState?.kind === 'fill') {
                                cellClass =
                                  dragState.sourceBlock.blockType === 'closed'
                                    ? 'bg-rose-100/90 ring-1 ring-inset ring-rose-600'
                                    : dragState.sourceBlock.blockType === 'checkin_closed'
                                      ? 'bg-amber-100/90 ring-1 ring-inset ring-amber-600'
                                      : 'bg-sky-100/90 ring-1 ring-inset ring-sky-600';
                              }

                              const titleParts: string[] = [formatDatePl(dateIso)];
                              if (reservation) {
                                titleParts.push(
                                  `${RESERVATION_STATUS_META[reservation.status].shortLabel}: ${reservation.guestName}`,
                                );
                              }
                              if (block) {
                                if (block.blockType === 'closed') {
                                  titleParts.push('Pokój zamknięty');
                                } else if (block.blockType === 'checkin_closed') {
                                  titleParts.push('Blokada meldunku');
                                }
                                if (block.allowedSource) {
                                  titleParts.push(
                                    `Tylko: ${RESERVATION_SOURCE_LABELS[block.allowedSource]}`,
                                  );
                                }
                                if (block.reason) titleParts.push(block.reason);
                              }

                              const isAnchorCell =
                                dragState?.kind === 'fill' &&
                                dragState.anchorUnitId === unit.id &&
                                dragState.anchorIso === dateIso;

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
                                    if (hasBlockSetting && block) {
                                      const nextDrag: DragState = {
                                        kind: 'fill',
                                        anchorUnitId: unit.id,
                                        currentUnitId: unit.id,
                                        roomTypeId: roomType.id,
                                        anchorIso: dateIso,
                                        currentIso: dateIso,
                                        sourceBlock: {
                                          blockType: block.blockType,
                                          allowedSource: block.allowedSource ?? null,
                                          reason: block.reason,
                                        },
                                      };
                                      dragRef.current = nextDrag;
                                      setDragState(nextDrag);
                                      return;
                                    }
                                    const nextDrag: DragState = {
                                      kind: 'block',
                                      unitId: unit.id,
                                      roomTypeId: roomType.id,
                                      anchorIso: dateIso,
                                      currentIso: dateIso,
                                    };
                                    dragRef.current = nextDrag;
                                    setDragState(nextDrag);
                                  }}
                                  onPointerEnter={() => {
                                    if (!dragRef.current) return;
                                    if (dragRef.current.kind === 'fill') {
                                      const updated: DragState = {
                                        ...dragRef.current,
                                        currentUnitId: unit.id,
                                        currentIso: dateIso,
                                      };
                                      dragRef.current = updated;
                                      setDragState(updated);
                                      return;
                                    }
                                    if (
                                      dragRef.current.kind !== 'block' ||
                                      dragRef.current.unitId !== unit.id
                                    ) {
                                      return;
                                    }
                                    const updated: DragState = {
                                      ...dragRef.current,
                                      currentIso: dateIso,
                                    };
                                    dragRef.current = updated;
                                    setDragState(updated);
                                  }}
                                  onClick={() => {
                                    if (lastPointerTypeRef.current === 'mouse') return;
                                    openBlockDrawer(unit, roomType, dateIso, dateIso);
                                  }}
                                  className={`group relative flex h-11 shrink-0 flex-col items-center justify-center border-r border-stone-200 px-1 text-center transition hover:brightness-95 ${
                                    hasBlockSetting && !dragState ? 'cursor-grab' : ''
                                  } ${cellClass}`}
                                >
                                  {inFillDrag && isFillMoved && dragState?.kind === 'fill' ? (
                                    renderBlockBadge(
                                      dragState.sourceBlock.blockType,
                                      dragState.sourceBlock.allowedSource,
                                      !isAnchorCell,
                                    )
                                  ) : block && (block.blockType || block.allowedSource) ? (
                                    renderBlockBadge(block.blockType, block.allowedSource)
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
                                  {hasBlockSetting && !dragState && (
                                    <span
                                      aria-hidden="true"
                                      className="pointer-events-none absolute right-0.5 bottom-0.5 h-1.5 w-1.5 rounded-[1px] bg-stone-500/70 opacity-0 transition-opacity group-hover:opacity-100"
                                    />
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
            </Fragment>
          ))}
        </div>
      </div>

      {/* Niezależne tło wysuwanego panelu — animuje wyłącznie opacity na GPU */}
      <div
        onClick={() => setDrawerTarget(null)}
        aria-hidden="true"
        className={`fixed inset-0 z-40 bg-stone-950/30 transition-opacity duration-200 ease-out ${
          isDrawerOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      {/* Wysuwany panel z prawej strony (wzór z ReservationModal) */}
      <div
        role="dialog"
        aria-modal={isDrawerOpen}
        aria-hidden={!isDrawerOpen}
        aria-labelledby="rooms-drawer-title"
        inert={!isDrawerOpen || undefined}
        style={{
          transform: isDrawerOpen ? 'translate3d(0, 0, 0)' : 'translate3d(100%, 0, 0)',
          transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
          contain: 'layout paint style',
        }}
        className={`fixed top-0 right-0 z-50 flex h-dvh w-full max-w-sm flex-col border-l border-stone-200 bg-white shadow-[-8px_0_24px_-12px_rgba(28,25,23,0.2)] will-change-transform sm:w-96 lg:w-1/4 lg:min-w-[340px] lg:max-w-none ${
          isDrawerOpen ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        {activeDrawer && (
          <>
            <div className="flex shrink-0 items-center justify-between border-b border-stone-200 px-5 py-3.5">
              <div className="min-w-0">
                <h2
                  id="rooms-drawer-title"
                  className="truncate text-base font-semibold text-stone-900"
                >
                  {activeDrawer.kind === 'rate'
                    ? 'Cennik za noc'
                    : 'Zarządzanie pokojem'}
                </h2>
                <p className="mt-0.5 truncate text-xs text-stone-500 tabular-nums">
                  {activeDrawer.kind === 'rate'
                    ? activeDrawer.roomType.name
                    : formatUnitName(
                        activeDrawer.unit.label,
                        activeDrawer.roomType.category,
                      )}{' '}
                  ·{' '}
                  {activeDrawer.startIso === activeDrawer.endIso
                    ? formatDatePl(activeDrawer.startIso)
                    : `${formatDatePl(activeDrawer.startIso)} – ${formatDatePl(activeDrawer.endIso)} (${formatNightsPl(selectedDaysCount)})`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerTarget(null)}
                aria-label="Zamknij"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {activeDrawer.kind === 'rate' ? (
              <form
                onSubmit={handleSaveRate}
                className="flex min-h-0 flex-1 flex-col"
              >
                <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <label
                        htmlFor="rooms-rate-input"
                        className="font-medium text-stone-700"
                      >
                        Stawka za noc (zł)
                      </label>
                      <span className="text-stone-400 tabular-nums">
                        Baza: {formatCurrencyPl(activeDrawer.roomType.pricePerNight)}
                      </span>
                    </div>
                    <input
                      ref={priceInputRef}
                      id="rooms-rate-input"
                      type="number"
                      min={1}
                      step={1}
                      value={priceInput}
                      onChange={(e) => setPriceInput(e.target.value)}
                      className="h-10 w-full rounded-lg border border-stone-300 px-3 text-base font-semibold text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                    />
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 tabular-nums">
                    {[
                      { label: '-10%', mult: 0.9 },
                      { label: 'Bazowa', mult: 1 },
                      { label: '+20%', mult: 1.2 },
                      { label: '+50%', mult: 1.5 },
                    ].map(({ label, mult }) => {
                      const presetVal = Math.round(
                        activeDrawer.roomType.pricePerNight * mult,
                      );
                      return (
                        <button
                          key={label}
                          type="button"
                          onClick={() => setPriceInput(String(presetVal))}
                          className="flex flex-col items-center rounded-lg border border-stone-200 bg-stone-50/70 py-1.5 text-[11px] font-medium text-stone-700 transition hover:border-emerald-700/40 hover:bg-emerald-50 hover:text-emerald-900"
                        >
                          <span>{label}</span>
                          <span className="text-[10px] text-stone-400">{presetVal} zł</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-between border-t border-stone-200 px-5 py-3.5">
                  <button
                    type="button"
                    onClick={handleResetRateToBase}
                    className="inline-flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-stone-500 transition hover:bg-stone-100 hover:text-stone-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Przywróć bazową
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDrawerTarget(null)}
                      className="h-9 rounded-lg border border-stone-200 bg-white px-3.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50"
                    >
                      Anuluj
                    </button>
                    <button
                      type="submit"
                      className="h-9 rounded-lg bg-emerald-700 px-4 text-xs font-medium text-white transition hover:bg-emerald-800"
                    >
                      Zapisz cenę
                    </button>
                  </div>
                </div>
              </form>
            ) : (
              <form
                onSubmit={handleSaveBlock}
                className="flex min-h-0 flex-1 flex-col"
              >
                <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
                  {/* Sekcja 1: Status pokoju (aktywny / nieaktywny) */}
                  <div className="space-y-2 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5">
                    <div className="flex items-center gap-2">
                      {blockMode === 'closed' ? (
                        <Lock className="h-4 w-4 shrink-0 text-rose-700" />
                      ) : (
                        <LockOpen className="h-4 w-4 shrink-0 text-emerald-700" />
                      )}
                      <span className="text-xs font-semibold text-stone-900">
                        Status pokoju w wybranym terminie
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setBlockMode(null)}
                        className={`rounded-lg border px-2 py-2 text-[11px] font-semibold transition ${
                          blockMode === null
                            ? 'border-emerald-700 bg-emerald-700 text-white'
                            : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100'
                        }`}
                      >
                        Aktywny
                      </button>
                      <button
                        type="button"
                        onClick={() => setBlockMode('closed')}
                        className={`rounded-lg border px-2 py-2 text-[11px] font-semibold transition ${
                          blockMode === 'closed'
                            ? 'border-rose-700 bg-rose-700 text-white'
                            : 'border-stone-200 bg-white text-stone-700 hover:bg-rose-50 hover:text-rose-800'
                        }`}
                      >
                        Nieaktywny
                      </button>
                    </div>

                    <p className="text-[11px] text-stone-500">
                      {blockMode === 'closed'
                        ? 'Pokój jest nieaktywny (wyłączony z rezerwacji) w wybranych dniach.'
                        : 'Pokój jest aktywny (dostępny do rezerwacji) w wybranych dniach.'}
                    </p>
                  </div>

                  {/* Sekcja 2: Dozwolone źródło rezerwacji */}
                  <div
                    className={`space-y-2 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 transition ${
                      blockMode === 'closed' ? 'opacity-50' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-stone-900">
                        Dozwolone źródło rezerwacji
                      </span>
                      {allowedSourceMode && (
                        <button
                          type="button"
                          onClick={() => setAllowedSourceMode(null)}
                          className="text-[11px] font-medium text-stone-500 transition hover:text-stone-800"
                        >
                          Wszystkie
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { value: null, label: 'Wszystkie' },
                          { value: 'website', label: 'Strona WWW' },
                          { value: 'booking_com', label: 'Booking.com' },
                          { value: 'direct', label: 'Bezpośrednia' },
                          { value: 'beds24', label: 'Beds24' },
                          { value: 'other', label: 'Inne' },
                        ] as Array<{ value: ReservationSource | null; label: string }>
                      ).map((opt) => {
                        const isSelected = allowedSourceMode === opt.value;
                        return (
                          <button
                            key={opt.value ?? 'all'}
                            type="button"
                            disabled={blockMode === 'closed'}
                            onClick={() => setAllowedSourceMode(opt.value)}
                            className={`rounded-lg border px-2 py-2 text-[11px] font-semibold transition disabled:cursor-not-allowed ${
                              isSelected
                                ? opt.value === null
                                  ? 'border-emerald-700 bg-emerald-700 text-white'
                                  : 'border-sky-700 bg-sky-700 text-white'
                                : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    <p className="text-[11px] text-stone-500">
                      {blockMode === 'closed'
                        ? 'Pokój jest zamknięty — warunek źródła nie ma zastosowania.'
                        : allowedSourceMode
                          ? `Wyłącznie rezerwacje ze źródła „${RESERVATION_SOURCE_LABELS[allowedSourceMode]}”.`
                          : 'Pokój przyjmuje rezerwacje ze wszystkich źródeł (domyślnie).'}
                    </p>
                  </div>

                  {/* Sekcja 3: Cena za noc w wybranym terminie */}
                  <div className="space-y-3 border-t border-stone-200 pt-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                        Cena za noc ({activeDrawer.roomType.name})
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          setPriceInput(String(activeDrawer.roomType.pricePerNight));
                          setResetPriceToBase(true);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-500 transition hover:text-stone-800"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Bazowa ({formatCurrencyPl(activeDrawer.roomType.pricePerNight)})
                      </button>
                    </div>

                    <div>
                      <label
                        htmlFor="rooms-unit-rate-input"
                        className="mb-1 block text-xs font-medium text-stone-700"
                      >
                        Stawka za noc (zł)
                      </label>
                      <input
                        id="rooms-unit-rate-input"
                        type="number"
                        min={1}
                        step={1}
                        value={priceInput}
                        onChange={(e) => {
                          setPriceInput(e.target.value);
                          setResetPriceToBase(false);
                        }}
                        className="h-10 w-full rounded-lg border border-stone-300 px-3 text-base font-semibold text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                      />
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 tabular-nums">
                      {[
                        { label: '-10%', mult: 0.9 },
                        { label: 'Bazowa', mult: 1 },
                        { label: '+20%', mult: 1.2 },
                        { label: '+50%', mult: 1.5 },
                      ].map(({ label, mult }) => {
                        const presetVal = Math.round(
                          activeDrawer.roomType.pricePerNight * mult,
                        );
                        return (
                          <button
                            key={label}
                            type="button"
                            onClick={() => {
                              setPriceInput(String(presetVal));
                              setResetPriceToBase(mult === 1);
                            }}
                            className="flex flex-col items-center rounded-lg border border-stone-200 bg-stone-50/70 py-1.5 text-[11px] font-medium text-stone-700 transition hover:border-emerald-700/40 hover:bg-emerald-50 hover:text-emerald-900"
                          >
                            <span>{label}</span>
                            <span className="text-[10px] text-stone-400">{presetVal} zł</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-end gap-2 border-t border-stone-200 px-5 py-3.5">
                  <button
                    type="button"
                    onClick={() => setDrawerTarget(null)}
                    className="h-9 rounded-lg border border-stone-200 bg-white px-3.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50"
                  >
                    Anuluj
                  </button>
                  <button
                    type="submit"
                    className="h-9 rounded-lg bg-emerald-700 px-4 text-xs font-medium text-white transition hover:bg-emerald-800"
                  >
                    Zapisz zmiany
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
