import { AlertTriangle, Ban, ChevronDown, ChevronLeft, ChevronRight, Lock, Plus } from 'lucide-react';
import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  formatUnitName,
  RESERVATION_SOURCE_LABELS,
  RESERVATION_SOURCE_SHORT_LABELS,
  type DailyRatesMap,
  type Reservation,
  type ReservationSource,
  type RoomBlock,
  type RoomBlockType,
  type RoomType,
  type Unit,
} from '../types/schedule';
import { activeUnitsOfType } from '../utils/availability';
import {
  computeBarInteraction,
  type BarDragMode,
} from '../utils/barDrag';
import { calculateBarGeometry } from '../utils/barGeometry';
import { isStayStarted } from '../utils/collision';
import {
  addDays,
  diffDays,
  formatCurrencyPl,
  formatDatePl,
  formatDayShort,
  formatMonthYear,
  formatNightsPl,
  getDayOfMonth,
  getYearMonth,
  groupDatesByMonth,
  isWeekend,
  todayIso,
} from '../utils/dateUtils';
import {
  calculateMonthlyOccupancy,
  countBlockedNightsInMonth,
} from '../utils/occupancy';
import { calculateStayPrice } from '../utils/pricing';
import {
  isDateAvailableForCheckIn,
  resolveDragRange,
  suggestStayRange,
  suggestTypeStayRange,
  type StayRange,
} from '../utils/slotSuggestion';
import type { PendingBarChange } from './ConfirmMoveModal';
import { ReservationBar } from './ReservationBar';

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

function formatShortPl(iso: string): string {
  return formatDatePl(iso).slice(0, 5);
}

interface DragSelection {
  roomTypeId: string;
  unitId: string;
  anchorIso: string;
  currentIso: string;
}

interface BlockFillDrag {
  anchorUnitId: string;
  currentUnitId: string;
  roomTypeId: string;
  anchorIso: string;
  currentIso: string;
  canStartReservationOnClick: boolean;
  sourceBlock: {
    blockType: RoomBlockType | null;
    allowedSource: ReservationSource | null;
    reason?: string;
  };
}

function renderBlockCellBadge(
  blockType: RoomBlockType | null,
  allowedSource: ReservationSource | null | undefined,
  muted = false,
) {
  const opacityClass = muted ? 'opacity-75' : '';
  if (blockType) {
    return (
      <span
        className={`inline-flex flex-col items-center gap-0.5 text-[9px] font-semibold leading-none ${opacityClass} ${
          blockType === 'closed' ? 'text-rose-700/85' : 'text-amber-800/85'
        }`}
      >
        {blockType === 'closed' ? (
          <Ban className="h-3 w-3" />
        ) : (
          <Lock className="h-3 w-3" />
        )}
        {blockType === 'closed' ? 'Zamk.' : 'Meld.'}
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

interface ActiveBarDrag {
  mode: BarDragMode;
  reservation: Reservation;
  startX: number;
  startY: number;
  deltaDays: number;
  targetRoomTypeId: string;
  targetUnitId: string | null;
  hasMoved: boolean;
}

export interface ScrollCommand {
  dateIso: string;
  behavior: ScrollBehavior;
  nonce: number;
}

interface ScheduleGridProps {
  roomTypes: RoomType[];
  units: Unit[];
  reservations: Reservation[];
  roomBlocks?: RoomBlock[];
  dailyRates?: DailyRatesMap;
  dates: string[];
  activeMonthIso: string;
  scrollCommand: ScrollCommand | null;
  pendingBarChange: PendingBarChange | null;
  onShiftPrev: () => void;
  onShiftNext: () => void;
  onExtendLeft: (days: number) => void;
  onExtendRight: (days: number) => void;
  onVisibleRangeChange: (visibleStartIso: string, visibleEndIso: string) => void;
  onSelectRange: (
    roomTypeId: string,
    unitId: string | null,
    checkIn: string,
    checkOut: string,
  ) => void;
  onSelectReservation: (reservation: Reservation) => void;
  onQuickUnitMove: (reservation: Reservation, nextUnitId: string) => void;
  onRequestBarChange: (change: PendingBarChange) => void;
  onSetRoomBlockRange?: (
    unitId: string,
    roomTypeId: string,
    startIso: string,
    endIsoInclusive: string,
    blockType: RoomBlockType | null,
    reason?: string,
    allowedSource?: ReservationSource | null,
  ) => void;
}

const EXTEND_CHUNK_DAYS = 60;
const EDGE_THRESHOLD_PX = 360;
const BAR_DRAG_THRESHOLD_PX = 6;
const VIRTUAL_OVERSCAN_DAYS = 16;
const VIRTUAL_RECOMPUTE_MARGIN = 6;

export function ScheduleGrid({
  roomTypes,
  units,
  reservations,
  roomBlocks = [],
  dailyRates,
  dates,
  activeMonthIso,
  scrollCommand,
  pendingBarChange,
  onShiftPrev,
  onShiftNext,
  onExtendLeft,
  onExtendRight,
  onVisibleRangeChange,
  onSelectRange,
  onSelectReservation,
  onQuickUnitMove,
  onRequestBarChange,
  onSetRoomBlockRange,
}: ScheduleGridProps) {
  const isCompact = useIsCompactViewport();
  const roomColWidth = isCompact ? 132 : 228;
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const lastScrollLeftRef = useRef(0);
  const wasHiddenRef = useRef(false);
  const [containerWidth, setContainerWidth] = useState(0);

  useLayoutEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const updateWidth = () => {
      if (el.clientWidth <= 0) {
        wasHiddenRef.current = true;
        return;
      }
      if (wasHiddenRef.current) {
        wasHiddenRef.current = false;
        if (el.scrollLeft === 0 && lastScrollLeftRef.current > 0) {
          el.scrollLeft = lastScrollLeftRef.current;
        }
      }
      setContainerWidth(el.clientWidth);
    };
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const dayWidth = isCompact
    ? 34
    : containerWidth > roomColWidth
      ? Math.max(28, Math.floor((containerWidth - roomColWidth) / 31))
      : 40;

  const today = todayIso();
  const rangeStart = dates[0];
  const totalDays = dates.length;
  const timelineWidth = totalDays * dayWidth;

  const prevRangeStartRef = useRef<string>(rangeStart);
  const extendingRef = useRef(false);
  const lastReportedRangeRef = useRef<string>('');
  const scrollRafRef = useRef<number | null>(null);
  const [virtualWindow, setVirtualWindow] = useState<{ start: number; end: number }>(() => ({
    start: 0,
    end: Math.min(Math.max(0, totalDays - 1), 65),
  }));

  const monthSpans = useMemo(() => groupDatesByMonth(dates), [dates]);
  const [collapsedTypes, setCollapsedTypes] = useState<Record<string, boolean>>({});

  const [hoverSlot, setHoverSlot] = useState<{ unitId: string; dateIso: string } | null>(null);
  const [dragState, setDragState] = useState<DragSelection | null>(null);
  const dragRef = useRef<DragSelection | null>(null);
  const [blockFillDrag, setBlockFillDrag] = useState<BlockFillDrag | null>(null);
  const blockFillDragRef = useRef<BlockFillDrag | null>(null);
  const [barDrag, setBarDrag] = useState<ActiveBarDrag | null>(null);
  const barDragRef = useRef<ActiveBarDrag | null>(null);
  const lastPointerTypeRef = useRef<string>('mouse');

  const toggleType = (typeId: string) => {
    setCollapsedTypes((prev) => ({ ...prev, [typeId]: !prev[typeId] }));
  };

  const unitsByType = useMemo(() => {
    const map = new Map<string, Unit[]>();
    for (const rt of roomTypes) map.set(rt.id, []);
    for (const unit of units) {
      const list = map.get(unit.roomTypeId);
      if (list) list.push(unit);
    }
    return map;
  }, [roomTypes, units]);

  const reservationsByUnit = useMemo(() => {
    const map = new Map<string, Reservation[]>();
    for (const unit of units) map.set(unit.id, []);
    for (const res of reservations) {
      if (!res.unitId) continue;
      const list = map.get(res.unitId);
      if (list) list.push(res);
    }
    return map;
  }, [units, reservations]);

  const reservationsByType = useMemo(() => {
    const map = new Map<string, Reservation[]>();
    for (const rt of roomTypes) map.set(rt.id, []);
    for (const res of reservations) {
      const list = map.get(res.roomTypeId);
      if (list) list.push(res);
    }
    return map;
  }, [roomTypes, reservations]);

  const unassignedReservations = useMemo(
    () => reservations.filter((r) => !r.unitId),
    [reservations],
  );

  const roomTypeById = useMemo(() => {
    const map = new Map<string, RoomType>();
    for (const rt of roomTypes) map.set(rt.id, rt);
    return map;
  }, [roomTypes]);

  const { blockByUnitAndDate, blocksByUnit, blocksByType } = useMemo(() => {
    const byCell = new Map<string, RoomBlock>();
    const byUnit = new Map<string, RoomBlock[]>();
    const byType = new Map<string, RoomBlock[]>();
    const activeUnitIds = new Set(units.filter((u) => u.active).map((u) => u.id));
    for (const block of roomBlocks) {
      byCell.set(`${block.unitId}::${block.date}`, block);
      const uList = byUnit.get(block.unitId) ?? [];
      uList.push(block);
      byUnit.set(block.unitId, uList);
      if (activeUnitIds.has(block.unitId)) {
        const tList = byType.get(block.roomTypeId) ?? [];
        tList.push(block);
        byType.set(block.roomTypeId, tList);
      }
    }
    return {
      blockByUnitAndDate: byCell,
      blocksByUnit: byUnit,
      blocksByType: byType,
    };
  }, [roomBlocks, units]);

  const activeCountByType = useMemo(() => {
    const map = new Map<string, number>();
    for (const rt of roomTypes) {
      map.set(rt.id, activeUnitsOfType(rt.id, units).length);
    }
    return map;
  }, [roomTypes, units]);

  const activeUnitsCount = useMemo(
    () => units.filter((u) => u.active).length,
    [units],
  );

  const dateMetaList = useMemo(
    () =>
      dates.map((iso) => ({
        iso,
        isToday: iso === today,
        weekend: isWeekend(iso),
        isFirstOfMonth: iso.endsWith('-01'),
        dayShort: formatDayShort(iso),
        dayOfMonth: getDayOfMonth(iso),
      })),
    [dates, today],
  );

  const bookedCountByTypeAndDate = useMemo(() => {
    const map = new Map<string, number>();
    if (totalDays === 0) return map;
    const rangeEndExclusive = addDays(rangeStart, totalDays);
    for (const res of reservations) {
      if (res.checkOut <= rangeStart || res.checkIn >= rangeEndExclusive) continue;
      const clampedStart = res.checkIn < rangeStart ? rangeStart : res.checkIn;
      const clampedEnd = res.checkOut > rangeEndExclusive ? rangeEndExclusive : res.checkOut;
      const nights = diffDays(clampedStart, clampedEnd);
      for (let i = 0; i < nights; i += 1) {
        const iso = addDays(clampedStart, i);
        const key = `${res.roomTypeId}::${iso}`;
        map.set(key, (map.get(key) ?? 0) + 1);
      }
    }
    return map;
  }, [reservations, rangeStart, totalDays]);

  const syncVirtualWindow = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el || el.clientWidth <= 0 || totalDays === 0) return;
    const visibleTimelinePx = Math.max(dayWidth, el.clientWidth - roomColWidth);
    const visStart = Math.max(0, Math.floor(el.scrollLeft / dayWidth));
    const visEnd = Math.min(
      totalDays - 1,
      visStart + Math.max(1, Math.ceil(visibleTimelinePx / dayWidth)) - 1,
    );

    setVirtualWindow((prev) => {
      const clampedPrevEnd = Math.min(prev.end, totalDays - 1);
      const needsUpdate =
        prev.start > visStart - VIRTUAL_RECOMPUTE_MARGIN ||
        clampedPrevEnd < visEnd + VIRTUAL_RECOMPUTE_MARGIN ||
        prev.end >= totalDays;
      if (!needsUpdate) return prev;
      const nextStart = Math.max(0, visStart - VIRTUAL_OVERSCAN_DAYS);
      const nextEnd = Math.min(totalDays - 1, visEnd + VIRTUAL_OVERSCAN_DAYS);
      if (nextStart === prev.start && nextEnd === prev.end) return prev;
      return { start: nextStart, end: nextEnd };
    });
  }, [dayWidth, roomColWidth, totalDays]);

  const reportVisibleRange = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el || el.clientWidth <= 0 || totalDays === 0) return;

    const visibleTimelinePx = Math.max(dayWidth, el.clientWidth - roomColWidth);
    const startIdx = Math.max(
      0,
      Math.min(totalDays - 1, Math.floor(el.scrollLeft / dayWidth)),
    );
    const visibleCount = Math.max(1, Math.ceil(visibleTimelinePx / dayWidth));
    const endIdx = Math.min(totalDays - 1, startIdx + visibleCount - 1);

    const visibleStartIso = addDays(rangeStart, startIdx);
    const visibleEndIso = addDays(rangeStart, endIdx);
    const key = `${visibleStartIso}:${visibleEndIso}`;

    if (key !== lastReportedRangeRef.current) {
      lastReportedRangeRef.current = key;
      onVisibleRangeChange(visibleStartIso, visibleEndIso);
    }
    syncVirtualWindow();
  }, [dayWidth, roomColWidth, rangeStart, totalDays, onVisibleRangeChange, syncVirtualWindow]);

  // Kompensacja scrollLeft po doklejeniu dni po lewej stronie (brak przeskoku widoku)
  useLayoutEffect(() => {
    const prevStart = prevRangeStartRef.current;
    prevRangeStartRef.current = rangeStart;
    extendingRef.current = false;

    const el = scrollContainerRef.current;
    if (!el) return;

    const prependedDays = diffDays(rangeStart, prevStart);
    if (prependedDays > 0) {
      el.scrollLeft += prependedDays * dayWidth;
    }
    reportVisibleRange();
  }, [rangeStart, totalDays, dayWidth, reportVisibleRange]);

  // Obsługa jawnego przewinięcia do zadanej daty (start, Dziś, wybór miesiąca, strzałki)
  useEffect(() => {
    if (!scrollCommand) return;
    const el = scrollContainerRef.current;
    if (!el) return;

    const offsetDays = diffDays(rangeStart, scrollCommand.dateIso);
    if (offsetDays < 0 || offsetDays >= totalDays) return;

    const targetLeft = Math.max(0, offsetDays * dayWidth);
    el.scrollTo({ left: targetLeft, behavior: scrollCommand.behavior });
    // Natychmiast zaktualizuj raportowany zakres dla scrolla instant
    if (scrollCommand.behavior === 'auto') {
      requestAnimationFrame(reportVisibleRange);
    }
  }, [scrollCommand, rangeStart, totalDays, dayWidth, reportVisibleRange]);

  // Aktualizuj widoczny zakres przy zmianie rozmiaru okna
  useEffect(() => {
    window.addEventListener('resize', reportVisibleRange);
    return () => window.removeEventListener('resize', reportVisibleRange);
  }, [reportVisibleRange]);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, []);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (el && el.clientWidth > 0) {
      lastScrollLeftRef.current = el.scrollLeft;
    }

    if (scrollRafRef.current === null) {
      scrollRafRef.current = requestAnimationFrame(() => {
        scrollRafRef.current = null;
        reportVisibleRange();
      });
    }

    if (!el || extendingRef.current) return;

    const distanceRight = el.scrollWidth - (el.scrollLeft + el.clientWidth);
    if (distanceRight < EDGE_THRESHOLD_PX) {
      extendingRef.current = true;
      onExtendRight(EXTEND_CHUNK_DAYS);
      return;
    }

    if (el.scrollLeft < EDGE_THRESHOLD_PX) {
      extendingRef.current = true;
      onExtendLeft(EXTEND_CHUNK_DAYS);
    }
  };

  const orderedVisibleUnits = useMemo(() => {
    const list: Array<{ unit: Unit; roomType: RoomType }> = [];
    for (const rt of roomTypes) {
      if (collapsedTypes[rt.id]) continue;
      for (const unit of unitsByType.get(rt.id) ?? []) {
        list.push({ unit, roomType: rt });
      }
    }
    return list;
  }, [roomTypes, collapsedTypes, unitsByType]);

  const unitIndexById = useMemo(() => {
    const map = new Map<string, number>();
    orderedVisibleUnits.forEach(({ unit }, idx) => map.set(unit.id, idx));
    return map;
  }, [orderedVisibleUnits]);

  useEffect(() => {
    blockFillDragRef.current = blockFillDrag;
  }, [blockFillDrag]);

  const isBlockFillActive = blockFillDrag !== null;

  useEffect(() => {
    if (!isBlockFillActive) return;

    const handlePointerUp = () => {
      const active = blockFillDragRef.current;
      blockFillDragRef.current = null;
      setBlockFillDrag(null);
      setHoverSlot(null);
      if (!active) return;

      const hasMoved =
        active.anchorUnitId !== active.currentUnitId ||
        active.anchorIso !== active.currentIso;

      if (!hasMoved) {
        if (active.canStartReservationOnClick) {
          const unitRes = reservationsByUnit.get(active.anchorUnitId) ?? [];
          const suggested = suggestStayRange(active.anchorIso, unitRes, 3);
          if (suggested) {
            onSelectRange(
              active.roomTypeId,
              active.anchorUnitId,
              suggested.checkIn,
              suggested.checkOut,
            );
          }
        }
        return;
      }

      if (!onSetRoomBlockRange) return;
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
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        blockFillDragRef.current = null;
        setBlockFillDrag(null);
      }
    };

    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    isBlockFillActive,
    orderedVisibleUnits,
    unitIndexById,
    reservationsByUnit,
    onSelectRange,
    onSetRoomBlockRange,
  ]);

  useEffect(() => {
    dragRef.current = dragState;
  }, [dragState]);

  useEffect(() => {
    if (!dragState) return;

    const handlePointerUp = () => {
      const active = dragRef.current;
      dragRef.current = null;
      setDragState(null);
      setHoverSlot(null);

      if (!active) return;
      const unitRes = reservationsByUnit.get(active.unitId) ?? [];
      const resolved = resolveDragRange(active.anchorIso, active.currentIso, unitRes, 3);
      if (resolved) {
        onSelectRange(active.roomTypeId, active.unitId, resolved.checkIn, resolved.checkOut);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dragRef.current = null;
        setDragState(null);
      }
    };

    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [dragState !== null, reservationsByUnit, onSelectRange]);

  useEffect(() => {
    barDragRef.current = barDrag;
  }, [barDrag]);

  const handleBarDragStart = useCallback(
    (reservation: Reservation, mode: BarDragMode, clientX: number, clientY: number) => {
      setHoverSlot(null);
      const next: ActiveBarDrag = {
        mode,
        reservation,
        startX: clientX,
        startY: clientY,
        deltaDays: 0,
        targetRoomTypeId: reservation.roomTypeId,
        targetUnitId: reservation.unitId,
        hasMoved: false,
      };
      barDragRef.current = next;
      setBarDrag(next);
    },
    [],
  );

  // Obsługa przesuwania / rozciągania kafelka rezerwacji
  useEffect(() => {
    if (!barDrag) return;

    const handlePointerMove = (e: PointerEvent) => {
      const current = barDragRef.current;
      if (!current) return;

      const dx = e.clientX - current.startX;
      const dy = e.clientY - current.startY;
      const hasMoved = current.hasMoved || Math.hypot(dx, dy) >= BAR_DRAG_THRESHOLD_PX;
      if (!hasMoved) return;

      const stayStarted = isStayStarted(current.reservation);
      const deltaDays = stayStarted ? 0 : Math.round(dx / dayWidth);
      let targetRoomTypeId = current.reservation.roomTypeId;
      let targetUnitId = current.reservation.unitId;

      if (current.mode === 'move') {
        const elements = document.elementsFromPoint(e.clientX, e.clientY);
        const rowEl = elements.find((el) => el.hasAttribute('data-unit-id'));
        const foundUnitId = rowEl?.getAttribute('data-unit-id');
        const foundTypeId = rowEl?.getAttribute('data-room-type-id');
        if (foundUnitId && foundTypeId) {
          targetUnitId = foundUnitId;
          targetRoomTypeId = foundTypeId;
        } else {
          targetUnitId = current.targetUnitId;
          targetRoomTypeId = current.targetRoomTypeId;
        }
      }

      if (
        current.hasMoved === hasMoved &&
        current.deltaDays === deltaDays &&
        current.targetUnitId === targetUnitId &&
        current.targetRoomTypeId === targetRoomTypeId
      ) {
        return;
      }

      const updated: ActiveBarDrag = {
        ...current,
        hasMoved,
        deltaDays,
        targetRoomTypeId,
        targetUnitId,
      };
      barDragRef.current = updated;
      setBarDrag(updated);
    };

    const handlePointerUp = () => {
      const active = barDragRef.current;
      barDragRef.current = null;
      setBarDrag(null);

      if (!active) return;

      if (!active.hasMoved) {
        onSelectReservation(active.reservation);
        return;
      }

      const result = computeBarInteraction({
        mode: active.mode,
        original: active.reservation,
        deltaDays: active.deltaDays,
        targetRoomTypeId: active.targetRoomTypeId,
        targetUnitId: active.targetUnitId,
        allReservations: reservations,
        units,
      });

      if (result.hasChanged && !result.blocked) {
        const onlyUnitChanged =
          result.roomTypeId === active.reservation.roomTypeId &&
          result.checkIn === active.reservation.checkIn &&
          result.checkOut === active.reservation.checkOut &&
          result.unitId &&
          result.unitId !== active.reservation.unitId;

        if (onlyUnitChanged && result.unitId) {
          // Szybkie „żonglowanie” jednostką w ramach tego samego typu bez modala
          onQuickUnitMove(active.reservation, result.unitId);
        } else {
          onRequestBarChange({
            mode: active.mode,
            reservation: active.reservation,
            nextRoomTypeId: result.roomTypeId,
            nextUnitId: result.unitId,
            nextUnitLocked: result.unitLocked,
            nextCheckIn: result.checkIn,
            nextCheckOut: result.checkOut,
          });
        }
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        barDragRef.current = null;
        setBarDrag(null);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [barDrag !== null, dayWidth, reservations, units, onSelectReservation, onQuickUnitMove, onRequestBarChange]);

  // Podgląd przenoszonego/rozciąganego kafelka
  const barPreview = useMemo<{
    reservation: Reservation;
    roomTypeId: string;
    unitId: string | null;
    checkIn: string;
    checkOut: string;
    nights: number;
    blocked: boolean;
    conflict: Reservation | null;
  } | null>(() => {
    if (barDrag && barDrag.hasMoved) {
      const result = computeBarInteraction({
        mode: barDrag.mode,
        original: barDrag.reservation,
        deltaDays: barDrag.deltaDays,
        targetRoomTypeId: barDrag.targetRoomTypeId,
        targetUnitId: barDrag.targetUnitId,
        allReservations: reservations,
        units,
      });
      return {
        reservation: barDrag.reservation,
        roomTypeId: result.roomTypeId,
        unitId: result.unitId,
        checkIn: result.checkIn,
        checkOut: result.checkOut,
        nights: result.nights,
        blocked: result.blocked,
        conflict: result.conflict,
      };
    }

    if (pendingBarChange) {
      return {
        reservation: pendingBarChange.reservation,
        roomTypeId: pendingBarChange.nextRoomTypeId,
        unitId: pendingBarChange.nextUnitId,
        checkIn: pendingBarChange.nextCheckIn,
        checkOut: pendingBarChange.nextCheckOut,
        nights: Math.max(
          1,
          diffDays(pendingBarChange.nextCheckIn, pendingBarChange.nextCheckOut),
        ),
        blocked: false,
        conflict: null,
      };
    }

    return null;
  }, [barDrag, pendingBarChange, reservations, units]);

  const isBlockFillMoved =
    blockFillDrag !== null &&
    (blockFillDrag.anchorUnitId !== blockFillDrag.currentUnitId ||
      blockFillDrag.anchorIso !== blockFillDrag.currentIso);

  const blockFillMinIso = blockFillDrag
    ? blockFillDrag.anchorIso <= blockFillDrag.currentIso
      ? blockFillDrag.anchorIso
      : blockFillDrag.currentIso
    : null;
  const blockFillMaxIso = blockFillDrag
    ? blockFillDrag.anchorIso <= blockFillDrag.currentIso
      ? blockFillDrag.currentIso
      : blockFillDrag.anchorIso
    : null;

  const blockFillUnitBounds = useMemo(() => {
    if (!blockFillDrag) return null;
    const idxA = unitIndexById.get(blockFillDrag.anchorUnitId);
    const idxB = unitIndexById.get(blockFillDrag.currentUnitId);
    if (idxA === undefined || idxB === undefined) return null;
    return { min: Math.min(idxA, idxB), max: Math.max(idxA, idxB) };
  }, [blockFillDrag, unitIndexById]);

  const activePreview = useMemo<{
    unitId: string;
    range: StayRange;
    isDragging: boolean;
  } | null>(() => {
    if (barPreview || blockFillDrag) return null;
    if (dragState) {
      const unitRes = reservationsByUnit.get(dragState.unitId) ?? [];
      const range = resolveDragRange(dragState.anchorIso, dragState.currentIso, unitRes, 3);
      return range ? { unitId: dragState.unitId, range, isDragging: true } : null;
    }
    if (hoverSlot) {
      const unitRes = reservationsByUnit.get(hoverSlot.unitId) ?? [];
      const range = suggestStayRange(hoverSlot.dateIso, unitRes, 3);
      return range ? { unitId: hoverSlot.unitId, range, isDragging: false } : null;
    }
    return null;
  }, [barPreview, dragState, hoverSlot, reservationsByUnit]);

  const { year: activeYear, month: activeMonth } = useMemo(
    () => getYearMonth(activeMonthIso),
    [activeMonthIso],
  );
  const activeMonthLabel = useMemo(
    () => formatMonthYear(activeMonthIso),
    [activeMonthIso],
  );

  const todayIndex = dates.indexOf(today);
  const todayLineLeftPx = todayIndex >= 0 ? todayIndex * dayWidth : null;
  const vStart = Math.max(0, Math.min(virtualWindow.start, Math.max(0, totalDays - 1)));
  const vEnd = Math.max(vStart, Math.min(virtualWindow.end, Math.max(0, totalDays - 1)));
  const visibleDateMetas = useMemo(
    () => (totalDays > 0 ? dateMetaList.slice(vStart, vEnd + 1) : []),
    [dateMetaList, totalDays, vStart, vEnd],
  );
  const leftSpacerWidthPx = vStart * dayWidth;

  return (
    <div
      ref={scrollContainerRef}
      onScroll={handleScroll}
      className={`schedule-scroll relative flex-1 overflow-auto bg-white pb-32 sm:pb-0 ${
        dragState || blockFillDrag || barDrag?.hasMoved ? 'select-none' : ''
      } ${
        isBlockFillMoved
          ? 'cursor-copy'
          : barDrag?.hasMoved
            ? barDrag.mode === 'move'
              ? 'cursor-grabbing'
              : 'cursor-ew-resize'
            : ''
      }`}
      onMouseLeave={() => {
        if (!dragState) setHoverSlot(null);
      }}
    >
      <div
        style={{ minWidth: `${roomColWidth + timelineWidth}px` }}
        className="relative"
      >
        {/* Przypięty nagłówek osi X */}
        <div className="sticky top-0 z-40 flex border-b border-stone-200 bg-white">
          {/* Lewy górny narożnik */}
          <div
            style={{ width: `${roomColWidth}px` }}
            className="sticky left-0 z-50 flex shrink-0 items-end border-r border-stone-200 bg-stone-50 px-3 py-2 sm:px-4"
          >
            <span className="text-[11px] font-medium uppercase tracking-wider text-stone-500 tabular-nums">
              Pokoje ({activeUnitsCount})
            </span>
          </div>

          {/* Nagłówek miesięcy i dni */}
          <div style={{ width: `${timelineWidth}px` }} className="relative shrink-0">
            {/* Wiersz miesięcy z przypiętymi strzałkami lewo/prawo nad kalendarzem */}
            <div className="relative flex h-8 items-stretch border-b border-stone-200 bg-stone-50/90">
              <button
                type="button"
                onClick={onShiftPrev}
                aria-label="Przesuń kalendarz w lewo"
                title="Przesuń kalendarz w lewo"
                style={{ left: `${roomColWidth}px` }}
                className="sticky z-30 -mr-8 flex w-8 shrink-0 items-center justify-center border-r border-stone-200 bg-stone-50/95 text-stone-600 transition hover:bg-stone-200/70 hover:text-stone-900"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              {monthSpans.map((span) => (
                <div
                  key={span.key}
                  style={{ width: `${span.days * dayWidth}px` }}
                  className="flex shrink-0 items-center border-r border-stone-200 px-2.5 text-xs font-medium text-stone-700 last:border-r-0 sm:px-3"
                >
                  <span
                    style={{ left: `${roomColWidth + 42}px` }}
                    className="sticky whitespace-nowrap"
                  >
                    {span.label}
                  </span>
                </div>
              ))}

              <button
                type="button"
                onClick={onShiftNext}
                aria-label="Przesuń kalendarz w prawo"
                title="Przesuń kalendarz w prawo"
                className="sticky right-0 z-30 -ml-8 flex w-8 shrink-0 items-center justify-center border-l border-stone-200 bg-stone-50/95 text-stone-600 transition hover:bg-stone-200/70 hover:text-stone-900"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="flex">
              {leftSpacerWidthPx > 0 && (
                <div style={{ width: `${leftSpacerWidthPx}px` }} className="shrink-0" />
              )}
              {visibleDateMetas.map(({ iso, isToday, weekend, isFirstOfMonth, dayShort, dayOfMonth }) => {
                const inPreviewRange =
                  (activePreview !== null &&
                    iso >= activePreview.range.checkIn &&
                    iso < activePreview.range.checkOut) ||
                  (barPreview !== null &&
                    !barPreview.conflict &&
                    iso >= barPreview.checkIn &&
                    iso < barPreview.checkOut);

                return (
                  <div
                    key={iso}
                    style={{ width: `${dayWidth}px` }}
                    className={`flex shrink-0 flex-col items-center justify-center border-r border-stone-100 py-1.5 text-center transition-colors last:border-r-0 ${
                      isFirstOfMonth ? 'border-l border-l-stone-300' : ''
                    } ${
                      inPreviewRange
                        ? 'bg-emerald-50/90'
                        : isToday
                          ? 'bg-emerald-50/80'
                          : weekend
                            ? 'bg-stone-50'
                            : 'bg-white'
                    }`}
                  >
                    <span
                      className={`text-[10px] font-medium uppercase ${
                        inPreviewRange || isToday
                          ? 'text-emerald-800'
                          : weekend
                            ? 'text-stone-500'
                            : 'text-stone-400'
                      }`}
                    >
                      {dayShort}
                    </span>
                    <span
                      className={`mt-0.5 flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium tabular-nums ${
                        isToday
                          ? 'bg-emerald-700 text-white'
                          : inPreviewRange
                            ? 'font-semibold text-emerald-900'
                            : weekend
                              ? 'text-stone-700'
                              : 'text-stone-900'
                      }`}
                    >
                      {dayOfMonth}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Wiersze typów pokoi oraz ich fizycznych jednostek */}
        <div className="relative divide-y divide-stone-200 border-b border-stone-200">
          {unassignedReservations.length > 0 && (
            <div className="flex min-h-[46px] bg-amber-50/60">
              <div
                style={{ width: `${roomColWidth}px` }}
                className="sticky left-0 z-30 flex shrink-0 flex-col justify-center border-r border-amber-200 bg-amber-50 px-2.5 py-1 sm:px-3"
              >
                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                  <span className="truncate">Do przydzielenia</span>
                </div>
                <span className="mt-0.5 text-[11px] text-amber-800/80 tabular-nums">
                  {unassignedReservations.length} rezerwacji bez pokoju
                </span>
              </div>
              <div style={{ width: `${timelineWidth}px` }} className="relative flex shrink-0">
                {unassignedReservations.map((reservation) => {
                  const roomType = roomTypeById.get(reservation.roomTypeId);
                  if (!roomType) return null;
                  const geometry = calculateBarGeometry(
                    reservation.checkIn,
                    reservation.checkOut,
                    rangeStart,
                    totalDays,
                    dayWidth,
                  );
                  return (
                    <ReservationBar
                      key={reservation.id}
                      reservation={reservation}
                      roomType={roomType}
                      dailyRates={dailyRates}
                      geometry={geometry}
                      isDimmed={barPreview?.reservation.id === reservation.id}
                      onSelect={onSelectReservation}
                      onDragStart={handleBarDragStart}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {roomTypes.map((roomType) => {
            const isCollapsed = Boolean(collapsedTypes[roomType.id]);
            const typeUnits = unitsByType.get(roomType.id) ?? [];
            const activeCount = activeCountByType.get(roomType.id) ?? 0;
            const typeReservations = reservationsByType.get(roomType.id) ?? [];
            const typeBlocks = blocksByType.get(roomType.id) ?? [];
            const typeOccupancy = calculateMonthlyOccupancy(
              typeReservations,
              activeCount,
              activeYear,
              activeMonth,
              typeBlocks,
            );

            return (
              <Fragment key={roomType.id}>
                {/* Nagłówek typu pokoju z dziennymi licznikami dostępności */}
                <div className="flex h-8 bg-stone-100/90">
                  <div
                    style={{ width: `${roomColWidth}px` }}
                    className="sticky left-0 z-30 flex shrink-0 border-r border-stone-200 bg-stone-100"
                  >
                    <button
                      type="button"
                      onClick={() => toggleType(roomType.id)}
                      aria-expanded={!isCollapsed}
                      className="flex h-full w-full items-center gap-1.5 px-2.5 text-left transition hover:bg-stone-200/60 sm:px-3"
                    >
                      {isCollapsed ? (
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-stone-500" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-stone-500" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-stone-900">
                          {roomType.name}
                        </div>
                        <div className="truncate text-[10px] text-stone-500 tabular-nums">
                          {roomType.capacity} os. · {formatCurrencyPl(roomType.pricePerNight)} ·{' '}
                          {typeOccupancy.percent}%
                        </div>
                      </div>
                      <span className="ml-auto shrink-0 rounded-full bg-white px-1.5 py-0.5 text-[10px] font-semibold text-stone-700 tabular-nums">
                        {activeCount} szt.
                      </span>
                    </button>
                  </div>

                  <div
                    style={{ width: `${timelineWidth}px` }}
                    className="relative z-10 flex shrink-0 bg-stone-50/70"
                  >
                    {leftSpacerWidthPx > 0 && (
                      <div style={{ width: `${leftSpacerWidthPx}px` }} className="shrink-0" />
                    )}
                    {visibleDateMetas.map(({ iso, isFirstOfMonth }) => {
                      const closedUnitsOnDate = typeUnits.filter((u) => {
                        if (!u.active) return false;
                        const b = blockByUnitAndDate.get(`${u.id}::${iso}`);
                        if (!b || b.blockType !== 'closed') return false;
                        const uRes = reservationsByUnit.get(u.id) ?? [];
                        return !uRes.some((r) => r.checkIn <= iso && iso < r.checkOut);
                      }).length;
                      const booked = bookedCountByTypeAndDate.get(`${roomType.id}::${iso}`) ?? 0;
                      const avail = activeCount - booked - closedUnitsOnDate;
                      const isFull = avail <= 0;
                      return (
                        <button
                          key={iso}
                          type="button"
                          style={{ width: `${dayWidth}px` }}
                          disabled={isFull}
                          title={`${roomType.name} (${iso}): wolne ${Math.max(0, avail)} z ${activeCount}`}
                          onClick={() => {
                            const suggested = suggestTypeStayRange(
                              iso,
                              roomType.id,
                              reservations,
                              units,
                              3,
                            );
                            if (suggested) {
                              onSelectRange(
                                roomType.id,
                                null,
                                suggested.checkIn,
                                suggested.checkOut,
                              );
                            }
                          }}
                          className={`flex h-full shrink-0 items-center justify-center border-r border-stone-200/70 text-[10px] font-semibold tabular-nums last:border-r-0 ${
                            isFirstOfMonth ? 'border-l border-l-stone-300' : ''
                          } ${
                            isFull
                              ? 'cursor-default bg-red-50/70 text-red-700'
                              : avail < activeCount
                                ? 'cursor-pointer text-amber-800 hover:bg-emerald-50'
                                : 'cursor-pointer text-stone-500 hover:bg-emerald-50'
                          }`}
                        >
                          {Math.max(0, avail)}/{activeCount}
                        </button>
                      );
                    })}
                    {todayLineLeftPx !== null && (
                      <div
                        style={{ left: `${todayLineLeftPx}px` }}
                        className="pointer-events-none absolute inset-y-0 z-10 w-px -translate-x-1/2 bg-emerald-600/40"
                      />
                    )}
                  </div>
                </div>

                {/* Wiersze fizycznych jednostek (pokoi) w tym typie */}
                {!isCollapsed &&
                  typeUnits.map((unit) => {
                    const unitReservations = reservationsByUnit.get(unit.id) ?? [];
                    const unitBlocks = blocksByUnit.get(unit.id) ?? [];
                    const occupancy = calculateMonthlyOccupancy(
                      unitReservations,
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
                          unitReservations,
                        )
                      : 0;
                    const occupancyBarColor =
                      occupancy.percent >= 70
                        ? 'bg-emerald-600'
                        : occupancy.percent >= 36
                          ? 'bg-emerald-500'
                          : occupancy.percent >= 21
                            ? 'bg-amber-500'
                            : occupancy.percent > 0
                              ? 'bg-rose-500'
                              : 'bg-stone-200';
                    const occupancyTextColor =
                      occupancy.percent >= 70
                        ? 'text-emerald-800'
                        : occupancy.percent >= 36
                          ? 'text-emerald-700'
                          : occupancy.percent >= 21
                            ? 'text-amber-700'
                            : occupancy.percent > 0
                              ? 'text-rose-700'
                              : 'text-stone-400';
                    const occupancyTooltip = `${activeMonthLabel}: ${occupancy.bookedNights} z ${occupancy.totalCapacityNights} nocy (${occupancy.percent}%)${
                      blockedCount > 0 ? ` · ${blockedCount} zabl.` : ''
                    }`;
                    const rowPreview =
                      activePreview && activePreview.unitId === unit.id
                        ? activePreview
                        : null;
                    const ghostGeometry = rowPreview
                      ? calculateBarGeometry(
                          rowPreview.range.checkIn,
                          rowPreview.range.checkOut,
                          rangeStart,
                          totalDays,
                          dayWidth,
                        )
                      : null;

                    const rowBarPreview =
                      barPreview && barPreview.unitId === unit.id ? barPreview : null;
                    const rowBarPreviewGeometry = rowBarPreview
                      ? calculateBarGeometry(
                          rowBarPreview.checkIn,
                          rowBarPreview.checkOut,
                          rangeStart,
                          totalDays,
                          dayWidth,
                        )
                      : null;

                    return (
                      <div
                        key={unit.id}
                        data-unit-id={unit.id}
                        data-room-type-id={roomType.id}
                        className={`flex min-h-[44px] sm:min-h-[46px] ${
                          unit.active ? '' : 'opacity-55'
                        }`}
                      >
                        {/* Przypięta kolumna fizycznego pokoju */}
                        <div
                          style={{ width: `${roomColWidth}px` }}
                          className="sticky left-0 z-30 flex shrink-0 flex-col justify-center border-r border-stone-200 bg-white px-2.5 py-1 sm:px-3"
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="truncate text-xs font-medium text-stone-900">
                              {formatUnitName(unit.label, roomType.category)}
                            </span>
                            {!unit.active && (
                              <span className="shrink-0 rounded bg-stone-200 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-stone-600">
                                Wył.
                              </span>
                            )}
                          </div>

                          <div
                            title={occupancyTooltip}
                            className="mt-1 flex items-center gap-1.5"
                          >
                            <div
                              role="progressbar"
                              aria-label={`Obłożenie ${formatUnitName(unit.label, roomType.category)} w miesiącu ${activeMonthLabel}`}
                              aria-valuenow={occupancy.percent}
                              aria-valuemin={0}
                              aria-valuemax={100}
                              className="h-1 flex-1 overflow-hidden rounded-full bg-stone-100"
                            >
                              <div
                                style={{ width: `${occupancy.percent}%` }}
                                className={`h-full rounded-full transition-[width] duration-300 ease-out ${occupancyBarColor}`}
                              />
                            </div>
                            <span
                              className={`w-7 shrink-0 text-right text-[10px] font-semibold tabular-nums ${occupancyTextColor}`}
                            >
                              {occupancy.percent}%
                            </span>
                          </div>
                        </div>

                        {/* Siatka dni + ghost bar + paski rezerwacji */}
                        <div
                          style={{ width: `${timelineWidth}px` }}
                          className="relative flex shrink-0"
                        >
                          {leftSpacerWidthPx > 0 && (
                            <div style={{ width: `${leftSpacerWidthPx}px` }} className="shrink-0" />
                          )}
                          {visibleDateMetas.map(({ iso, isToday, weekend, isFirstOfMonth }) => {
                            const block = blockByUnitAndDate.get(`${unit.id}::${iso}`);
                            const hasBlockSetting = Boolean(
                              block && (block.blockType !== null || block.allowedSource !== null),
                            );
                            const hasBlockingRule = Boolean(block?.blockType);
                            const canStartHere =
                              unit.active &&
                              !hasBlockingRule &&
                              isDateAvailableForCheckIn(iso, unitReservations);
                            const unitIdx = unitIndexById.get(unit.id);
                            const inBlockFillDrag =
                              blockFillDrag !== null &&
                              blockFillUnitBounds !== null &&
                              unitIdx !== undefined &&
                              unitIdx >= blockFillUnitBounds.min &&
                              unitIdx <= blockFillUnitBounds.max &&
                              blockFillMinIso !== null &&
                              blockFillMaxIso !== null &&
                              iso >= blockFillMinIso &&
                              iso <= blockFillMaxIso;
                            const isBlockFillAnchor =
                              blockFillDrag !== null &&
                              blockFillDrag.anchorUnitId === unit.id &&
                              blockFillDrag.anchorIso === iso;
                            const blockLabel = block
                              ? block.blockType === 'closed'
                                ? 'Pokój zamknięty'
                                : block.blockType === 'checkin_closed'
                                  ? 'Blokada meldunku'
                                  : block.allowedSource
                                    ? `Tylko: ${RESERVATION_SOURCE_LABELS[block.allowedSource]}`
                                    : null
                              : null;
                            const cellTitle = blockLabel
                              ? `${formatUnitName(unit.label, roomType.category)} · ${formatDatePl(iso)} · ${blockLabel}${
                                  block?.reason ? ` (${block.reason})` : ''
                                }`
                              : undefined;

                            return (
                              <button
                                key={iso}
                                type="button"
                                style={{ width: `${dayWidth}px` }}
                                title={cellTitle}
                                aria-label={
                                  block
                                    ? `${formatUnitName(unit.label, roomType.category)} ${iso}: ${blockLabel}`
                                    : `Dodaj rezerwację w ${formatUnitName(unit.label, roomType.category)} od ${iso}`
                                }
                                onPointerEnter={(e) => {
                                  if (blockFillDragRef.current) {
                                    const updated: BlockFillDrag = {
                                      ...blockFillDragRef.current,
                                      currentUnitId: unit.id,
                                      currentIso: iso,
                                    };
                                    blockFillDragRef.current = updated;
                                    setBlockFillDrag(updated);
                                    return;
                                  }
                                  if (dragRef.current) {
                                    if (dragRef.current.unitId === unit.id) {
                                      setDragState((prev) =>
                                        prev ? { ...prev, currentIso: iso } : null,
                                      );
                                    }
                                    return;
                                  }
                                  if (e.pointerType !== 'touch' && unit.active && !hasBlockingRule) {
                                    setHoverSlot({ unitId: unit.id, dateIso: iso });
                                  } else if (hasBlockingRule) {
                                    setHoverSlot(null);
                                  }
                                }}
                                onPointerDown={(e) => {
                                  lastPointerTypeRef.current = e.pointerType;
                                  if (e.pointerType === 'touch') return;
                                  if (e.button !== 0) return;
                                  if (hasBlockSetting && block && onSetRoomBlockRange) {
                                    e.preventDefault();
                                    setHoverSlot(null);
                                    const nextFill: BlockFillDrag = {
                                      anchorUnitId: unit.id,
                                      currentUnitId: unit.id,
                                      roomTypeId: roomType.id,
                                      anchorIso: iso,
                                      currentIso: iso,
                                      canStartReservationOnClick: canStartHere,
                                      sourceBlock: {
                                        blockType: block.blockType,
                                        allowedSource: block.allowedSource ?? null,
                                        reason: block.reason,
                                      },
                                    };
                                    blockFillDragRef.current = nextFill;
                                    setBlockFillDrag(nextFill);
                                    return;
                                  }
                                  if (!canStartHere) return;
                                  e.preventDefault();
                                  const nextDrag: DragSelection = {
                                    roomTypeId: roomType.id,
                                    unitId: unit.id,
                                    anchorIso: iso,
                                    currentIso: iso,
                                  };
                                  dragRef.current = nextDrag;
                                  setDragState(nextDrag);
                                }}
                                onClick={(e) => {
                                  const isKeyboard = e.detail === 0;
                                  const isTouch = lastPointerTypeRef.current === 'touch';
                                  if ((!isKeyboard && !isTouch) || !canStartHere) return;
                                  const suggested = suggestStayRange(iso, unitReservations, 3);
                                  if (suggested) {
                                    onSelectRange(
                                      roomType.id,
                                      unit.id,
                                      suggested.checkIn,
                                      suggested.checkOut,
                                    );
                                  }
                                }}
                                className={`group relative flex h-full shrink-0 items-center justify-center border-r border-stone-100 transition-colors last:border-r-0 ${
                                  isFirstOfMonth ? 'border-l border-l-stone-200' : ''
                                } ${
                                  hasBlockSetting && onSetRoomBlockRange && !blockFillDrag
                                    ? 'cursor-grab'
                                    : canStartHere
                                      ? 'cursor-pointer'
                                      : 'cursor-default'
                                } ${
                                  inBlockFillDrag && blockFillDrag
                                    ? blockFillDrag.sourceBlock.blockType === 'closed'
                                      ? 'bg-rose-100/90 ring-1 ring-inset ring-rose-600'
                                      : blockFillDrag.sourceBlock.blockType === 'checkin_closed'
                                        ? 'bg-amber-100/90 ring-1 ring-inset ring-amber-600'
                                        : 'bg-sky-100/90 ring-1 ring-inset ring-sky-600'
                                    : block
                                      ? block.blockType === 'closed'
                                        ? 'bg-rose-50/90'
                                        : block.blockType === 'checkin_closed'
                                          ? 'bg-amber-50/90'
                                          : 'bg-sky-50/80'
                                      : isToday
                                        ? 'bg-emerald-50/35'
                                        : weekend
                                          ? 'bg-stone-50/80'
                                          : 'bg-white'
                                }`}
                              >
                                {inBlockFillDrag && isBlockFillMoved && blockFillDrag
                                  ? renderBlockCellBadge(
                                      blockFillDrag.sourceBlock.blockType,
                                      blockFillDrag.sourceBlock.allowedSource,
                                      !isBlockFillAnchor,
                                    )
                                  : block && (block.blockType || block.allowedSource)
                                    ? renderBlockCellBadge(block.blockType, block.allowedSource)
                                    : null}
                                {hasBlockSetting && onSetRoomBlockRange && !blockFillDrag && (
                                  <span
                                    aria-hidden="true"
                                    className="pointer-events-none absolute right-0.5 bottom-0.5 h-1.5 w-1.5 rounded-[1px] bg-stone-500/70 opacity-0 transition-opacity group-hover:opacity-100"
                                  />
                                )}
                              </button>
                            );
                          })}

                          {todayLineLeftPx !== null && (
                            <div
                              style={{ left: `${todayLineLeftPx}px` }}
                              className="pointer-events-none absolute inset-y-0 z-10 w-px -translate-x-1/2 bg-emerald-600/70"
                            />
                          )}

                          {rowPreview && ghostGeometry && ghostGeometry.visible && (
                            <div
                              style={{
                                left: `${ghostGeometry.left}px`,
                                width: `${ghostGeometry.width}px`,
                              }}
                              aria-hidden="true"
                              className={`pointer-events-none absolute top-1 bottom-1 z-20 flex flex-col justify-center overflow-hidden border border-dashed px-2 transition-[background-color,border-color] duration-100 sm:px-2.5 ${
                                rowPreview.isDragging
                                  ? 'border-emerald-700 bg-emerald-100/90 text-emerald-950'
                                  : 'border-emerald-600/70 bg-emerald-50/90 text-emerald-900'
                              } ${
                                ghostGeometry.clippedLeft && ghostGeometry.clippedRight
                                  ? 'rounded-none'
                                  : ghostGeometry.clippedLeft
                                    ? 'rounded-r-md rounded-l-none'
                                    : ghostGeometry.clippedRight
                                      ? 'rounded-l-md rounded-r-none'
                                      : 'rounded-md'
                              }`}
                            >
                              <div className="flex items-center gap-1 truncate text-xs font-medium leading-tight tabular-nums">
                                <Plus className="h-3 w-3 shrink-0 text-emerald-700" />
                                <span className="truncate">
                                  {formatNightsPl(rowPreview.range.nights)}
                                </span>
                                {ghostGeometry.width >= 150 && (
                                  <span className="truncate text-[11px] font-normal text-emerald-800/80">
                                    ·{' '}
                                    {formatCurrencyPl(
                                      calculateStayPrice(
                                        roomType,
                                        rowPreview.range.checkIn,
                                        rowPreview.range.checkOut,
                                        dailyRates,
                                      ).total,
                                    )}
                                  </span>
                                )}
                              </div>
                              {ghostGeometry.width >= 96 && (
                                <span className="mt-0.5 truncate text-[10px] leading-tight text-emerald-800/75 tabular-nums">
                                  {formatShortPl(rowPreview.range.checkIn)} –{' '}
                                  {formatShortPl(rowPreview.range.checkOut)}
                                </span>
                              )}
                            </div>
                          )}

                          {unitReservations.map((reservation) => {
                            const geometry = calculateBarGeometry(
                              reservation.checkIn,
                              reservation.checkOut,
                              rangeStart,
                              totalDays,
                              dayWidth,
                            );
                            const isDimmed =
                              barPreview?.reservation.id === reservation.id;
                            return (
                              <ReservationBar
                                key={reservation.id}
                                reservation={reservation}
                                roomType={roomType}
                                dailyRates={dailyRates}
                                geometry={geometry}
                                isDimmed={isDimmed}
                                onSelect={onSelectReservation}
                                onDragStart={handleBarDragStart}
                              />
                            );
                          })}

                          {rowBarPreview &&
                            rowBarPreviewGeometry &&
                            rowBarPreviewGeometry.visible && (
                              <div
                                style={{
                                  left: `${rowBarPreviewGeometry.left}px`,
                                  width: `${rowBarPreviewGeometry.width}px`,
                                }}
                                aria-hidden="true"
                                className={`pointer-events-none absolute top-1 bottom-1 z-[25] flex flex-col justify-center overflow-hidden rounded-md border px-2 shadow-md ${
                                  rowBarPreview.blocked
                                    ? 'border-red-400 bg-red-50/95 text-red-900 ring-2 ring-red-500/40'
                                    : 'border-emerald-700 bg-emerald-700/95 text-white ring-2 ring-emerald-700/35'
                                }`}
                              >
                                <span className="truncate text-xs font-semibold leading-tight">
                                  {rowBarPreview.blocked
                                    ? rowBarPreview.conflict
                                      ? `Przypięta: ${rowBarPreview.conflict.guestName}`
                                      : 'Brak wolnych pokoi tego typu'
                                    : rowBarPreview.reservation.guestName}
                                </span>
                                {rowBarPreviewGeometry.width >= 96 && (
                                  <span className="mt-0.5 truncate text-[10px] leading-tight opacity-90 tabular-nums">
                                    {formatNightsPl(rowBarPreview.nights)} ·{' '}
                                    {formatShortPl(rowBarPreview.checkIn)} –{' '}
                                    {formatShortPl(rowBarPreview.checkOut)}
                                  </span>
                                )}
                              </div>
                            )}
                        </div>
                      </div>
                    );
                  })}
              </Fragment>
            );
          })}
        </div>
      </div>
    </div>
  );
}
