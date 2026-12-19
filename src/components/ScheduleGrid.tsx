import { ChevronDown, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { DailyRatesMap, Reservation, Room } from '../types/schedule';
import {
  computeBarInteraction,
  type BarDragMode,
} from '../utils/barDrag';
import { calculateBarGeometry } from '../utils/barGeometry';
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
import { calculateRoomMonthlyOccupancy } from '../utils/occupancy';
import { calculateStayPrice } from '../utils/pricing';
import { groupRooms } from '../utils/roomGrouping';
import {
  isDateAvailableForCheckIn,
  resolveDragRange,
  suggestStayRange,
  type StayRange,
} from '../utils/slotSuggestion';
import type { PendingBarChange } from './ConfirmMoveModal';
import { ReservationBar } from './ReservationBar';
import type { ViewDensity } from './RibbonNav';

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
  roomId: string;
  anchorIso: string;
  currentIso: string;
}

interface ActiveBarDrag {
  mode: BarDragMode;
  reservation: Reservation;
  startX: number;
  startY: number;
  deltaDays: number;
  targetRoomId: string;
  hasMoved: boolean;
}

export interface ScrollCommand {
  dateIso: string;
  behavior: ScrollBehavior;
  nonce: number;
}

interface ScheduleGridProps {
  rooms: Room[];
  reservations: Reservation[];
  dailyRates?: DailyRatesMap;
  dates: string[];
  activeMonthIso: string;
  density: ViewDensity;
  scrollCommand: ScrollCommand | null;
  pendingBarChange: PendingBarChange | null;
  onShiftPrev: () => void;
  onShiftNext: () => void;
  onExtendLeft: (days: number) => void;
  onExtendRight: (days: number) => void;
  onVisibleRangeChange: (visibleStartIso: string, visibleEndIso: string) => void;
  onSelectRange: (roomId: string, checkIn: string, checkOut: string) => void;
  onSelectReservation: (reservation: Reservation) => void;
  onRequestBarChange: (change: PendingBarChange) => void;
}

const EXTEND_CHUNK_DAYS = 60;
const EDGE_THRESHOLD_PX = 360;
const BAR_DRAG_THRESHOLD_PX = 6;

export function ScheduleGrid({
  rooms,
  reservations,
  dailyRates,
  dates,
  activeMonthIso,
  density,
  scrollCommand,
  pendingBarChange,
  onShiftPrev,
  onShiftNext,
  onExtendLeft,
  onExtendRight,
  onVisibleRangeChange,
  onSelectRange,
  onSelectReservation,
  onRequestBarChange,
}: ScheduleGridProps) {
  const isCompact = useIsCompactViewport();
  const dayWidth =
    density === 'month' ? (isCompact ? 34 : 40) : isCompact ? 48 : 56;
  const roomColWidth = isCompact ? 132 : 228;

  const today = todayIso();
  const rangeStart = dates[0];
  const totalDays = dates.length;
  const timelineWidth = totalDays * dayWidth;

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const prevRangeStartRef = useRef<string>(rangeStart);
  const extendingRef = useRef(false);
  const lastReportedRangeRef = useRef<string>('');

  const monthSpans = useMemo(() => groupDatesByMonth(dates), [dates]);
  const roomGroups = useMemo(() => groupRooms(rooms), [rooms]);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const [hoverSlot, setHoverSlot] = useState<{ roomId: string; dateIso: string } | null>(null);
  const [dragState, setDragState] = useState<DragSelection | null>(null);
  const dragRef = useRef<DragSelection | null>(null);
  const [barDrag, setBarDrag] = useState<ActiveBarDrag | null>(null);
  const barDragRef = useRef<ActiveBarDrag | null>(null);
  const lastPointerTypeRef = useRef<string>('mouse');

  const toggleGroup = (groupKey: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }));
  };

  const reservationsByRoom = useMemo(() => {
    const map = new Map<string, Reservation[]>();
    for (const room of rooms) {
      map.set(room.id, []);
    }
    for (const res of reservations) {
      const list = map.get(res.roomId);
      if (list) list.push(res);
    }
    return map;
  }, [rooms, reservations]);

  // Raportuj widoczny zakres dat na podstawie pozycji scrolla
  const reportVisibleRange = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el || totalDays === 0) return;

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
  }, [dayWidth, roomColWidth, rangeStart, totalDays, onVisibleRangeChange]);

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

  const handleScroll = () => {
    reportVisibleRange();

    const el = scrollContainerRef.current;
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
      const roomRes = reservationsByRoom.get(active.roomId) ?? [];
      const resolved = resolveDragRange(active.anchorIso, active.currentIso, roomRes, 3);
      if (resolved) {
        onSelectRange(active.roomId, resolved.checkIn, resolved.checkOut);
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
  }, [dragState !== null, reservationsByRoom, onSelectRange]);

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
        targetRoomId: reservation.roomId,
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

      const deltaDays = Math.round(dx / dayWidth);
      let targetRoomId = current.reservation.roomId;

      if (current.mode === 'move') {
        const elements = document.elementsFromPoint(e.clientX, e.clientY);
        const rowEl = elements.find((el) => el.hasAttribute('data-room-id'));
        const foundRoomId = rowEl?.getAttribute('data-room-id');
        if (foundRoomId) {
          targetRoomId = foundRoomId;
        } else {
          targetRoomId = current.targetRoomId;
        }
      }

      if (
        current.hasMoved === hasMoved &&
        current.deltaDays === deltaDays &&
        current.targetRoomId === targetRoomId
      ) {
        return;
      }

      const updated: ActiveBarDrag = {
        ...current,
        hasMoved,
        deltaDays,
        targetRoomId,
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
        // Zwykłe kliknięcie kafelka -> otwórz prawy panel edycji
        onSelectReservation(active.reservation);
        return;
      }

      const result = computeBarInteraction({
        mode: active.mode,
        original: active.reservation,
        deltaDays: active.deltaDays,
        targetRoomId: active.targetRoomId,
        allReservations: reservations,
      });

      if (result.hasChanged && !result.conflict) {
        onRequestBarChange({
          mode: active.mode,
          reservation: active.reservation,
          nextRoomId: result.roomId,
          nextCheckIn: result.checkIn,
          nextCheckOut: result.checkOut,
        });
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
  }, [barDrag !== null, dayWidth, reservations, onSelectReservation, onRequestBarChange]);

  // Podgląd przenoszonego/rozciąganego kafelka (w trakcie ruchu lub w tle otwartego potykacza)
  const barPreview = useMemo<{
    reservation: Reservation;
    roomId: string;
    checkIn: string;
    checkOut: string;
    nights: number;
    conflict: Reservation | null;
  } | null>(() => {
    if (barDrag && barDrag.hasMoved) {
      const result = computeBarInteraction({
        mode: barDrag.mode,
        original: barDrag.reservation,
        deltaDays: barDrag.deltaDays,
        targetRoomId: barDrag.targetRoomId,
        allReservations: reservations,
      });
      return {
        reservation: barDrag.reservation,
        roomId: result.roomId,
        checkIn: result.checkIn,
        checkOut: result.checkOut,
        nights: result.nights,
        conflict: result.conflict,
      };
    }

    if (pendingBarChange) {
      return {
        reservation: pendingBarChange.reservation,
        roomId: pendingBarChange.nextRoomId,
        checkIn: pendingBarChange.nextCheckIn,
        checkOut: pendingBarChange.nextCheckOut,
        nights: Math.max(
          1,
          diffDays(pendingBarChange.nextCheckIn, pendingBarChange.nextCheckOut),
        ),
        conflict: null,
      };
    }

    return null;
  }, [barDrag, pendingBarChange, reservations]);

  const activePreview = useMemo<{
    roomId: string;
    range: StayRange;
    isDragging: boolean;
  } | null>(() => {
    if (barPreview) return null;
    if (dragState) {
      const roomRes = reservationsByRoom.get(dragState.roomId) ?? [];
      const range = resolveDragRange(dragState.anchorIso, dragState.currentIso, roomRes, 3);
      return range ? { roomId: dragState.roomId, range, isDragging: true } : null;
    }
    if (hoverSlot) {
      const roomRes = reservationsByRoom.get(hoverSlot.roomId) ?? [];
      const range = suggestStayRange(hoverSlot.dateIso, roomRes, 3);
      return range ? { roomId: hoverSlot.roomId, range, isDragging: false } : null;
    }
    return null;
  }, [barPreview, dragState, hoverSlot, reservationsByRoom]);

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

  return (
    <div
      ref={scrollContainerRef}
      onScroll={handleScroll}
      className={`schedule-scroll relative flex-1 overflow-auto bg-white pb-32 sm:pb-0 ${
        dragState || barDrag?.hasMoved ? 'select-none' : ''
      } ${
        barDrag?.hasMoved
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
        <div className="sticky top-0 z-30 flex border-b border-stone-200 bg-white">
          {/* Lewy górny narożnik */}
          <div
            style={{ width: `${roomColWidth}px` }}
            className="sticky left-0 z-40 flex shrink-0 items-end border-r border-stone-200 bg-stone-50 px-3 py-2 sm:px-4"
          >
            <span className="text-[11px] font-medium uppercase tracking-wider text-stone-500 tabular-nums">
              Pokoje ({rooms.length})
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
              {dates.map((iso) => {
                const isToday = iso === today;
                const weekend = isWeekend(iso);
                const isFirstOfMonth = iso.endsWith('-01');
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
                      {formatDayShort(iso)}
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
                      {getDayOfMonth(iso)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Wiersze pokoi pogrupowane wg liczby miejsc i typu */}
        <div className="relative divide-y divide-stone-200 border-b border-stone-200">
          {roomGroups.map((group) => {
            const isCollapsed = Boolean(collapsedGroups[group.key]);

            return (
              <Fragment key={group.key}>
                {/* Nagłówek sekcji grupy */}
                <div className="flex h-8 bg-stone-50/90">
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.key)}
                    aria-expanded={!isCollapsed}
                    style={{ width: `${roomColWidth}px` }}
                    className="sticky left-0 z-20 flex shrink-0 items-center gap-1.5 border-r border-stone-200 bg-stone-50 px-3 text-left transition hover:bg-stone-100/80 sm:px-4"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-stone-400" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 shrink-0 text-stone-400" />
                    )}
                    <span className="truncate text-[11px] font-semibold uppercase tracking-wider text-stone-600">
                      {group.label}
                    </span>
                    <span className="ml-auto text-[11px] font-medium text-stone-400 tabular-nums">
                      {group.rooms.length}
                    </span>
                  </button>

                  <div
                    style={{ width: `${timelineWidth}px` }}
                    className="relative shrink-0 bg-stone-50/60"
                  >
                    {todayLineLeftPx !== null && (
                      <div
                        style={{ left: `${todayLineLeftPx}px` }}
                        className="pointer-events-none absolute inset-y-0 z-10 w-px -translate-x-1/2 bg-emerald-600/40"
                      />
                    )}
                  </div>
                </div>

                {/* Wiersze pokoi w danej grupie */}
                {!isCollapsed &&
                  group.rooms.map((room) => {
                    const roomReservations = reservationsByRoom.get(room.id) ?? [];
                    const occupancy = calculateRoomMonthlyOccupancy(
                      roomReservations,
                      activeYear,
                      activeMonth,
                    );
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
                    const occupancyTooltip = `${activeMonthLabel}: ${occupancy.bookedNights} z ${occupancy.daysInMonth} nocy (${occupancy.percent}%)`;
                    const rowPreview =
                      activePreview && activePreview.roomId === room.id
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
                      barPreview && barPreview.roomId === room.id ? barPreview : null;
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
                        key={room.id}
                        data-room-id={room.id}
                        className="flex min-h-[68px] sm:min-h-[72px]"
                      >
                        {/* Przypięta kolumna pokoju */}
                        <div
                          style={{ width: `${roomColWidth}px` }}
                          className="sticky left-0 z-20 flex shrink-0 flex-col justify-center border-r border-stone-200 bg-white px-3 py-2 sm:px-4"
                        >
                          <span
                            title={room.name}
                            className="truncate text-xs font-medium text-stone-900 sm:text-sm"
                          >
                            {room.name}
                          </span>
                          <div className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-stone-500 tabular-nums">
                            <span>{room.capacity} os.</span>
                            <span className="text-stone-300">·</span>
                            <span className="text-stone-700">
                              {formatCurrencyPl(room.pricePerNight)}
                            </span>
                            <span className="hidden text-stone-300 sm:inline">·</span>
                            <span className="hidden truncate sm:inline">{room.floor}</span>
                          </div>

                          {/* Pasek postępu obłożenia pokoju w aktualnym miesiącu */}
                          <div
                            title={occupancyTooltip}
                            className="mt-1.5 flex items-center gap-2"
                          >
                            <div
                              role="progressbar"
                              aria-label={`Obłożenie ${room.name} w miesiącu ${activeMonthLabel}`}
                              aria-valuenow={occupancy.percent}
                              aria-valuemin={0}
                              aria-valuemax={100}
                              className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-100"
                            >
                              <div
                                style={{ width: `${occupancy.percent}%` }}
                                className={`h-full rounded-full transition-[width] duration-300 ease-out ${occupancyBarColor}`}
                              />
                            </div>
                            <span
                              className={`w-7 shrink-0 text-right text-[10px] font-semibold tabular-nums sm:w-8 sm:text-[11px] ${occupancyTextColor}`}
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
                          {dates.map((iso) => {
                            const isToday = iso === today;
                            const weekend = isWeekend(iso);
                            const isFirstOfMonth = iso.endsWith('-01');
                            const canStartHere = isDateAvailableForCheckIn(
                              iso,
                              roomReservations,
                            );

                            return (
                              <button
                                key={iso}
                                type="button"
                                style={{ width: `${dayWidth}px` }}
                                aria-label={`Dodaj rezerwację w ${room.name} od ${iso}`}
                                onPointerEnter={(e) => {
                                  if (dragRef.current) {
                                    if (dragRef.current.roomId === room.id) {
                                      setDragState((prev) =>
                                        prev ? { ...prev, currentIso: iso } : null,
                                      );
                                    }
                                    return;
                                  }
                                  if (e.pointerType !== 'touch') {
                                    setHoverSlot({ roomId: room.id, dateIso: iso });
                                  }
                                }}
                                onPointerDown={(e) => {
                                  lastPointerTypeRef.current = e.pointerType;
                                  if (e.pointerType === 'touch') return;
                                  if (e.button !== 0 || !canStartHere) return;
                                  e.preventDefault();
                                  const nextDrag: DragSelection = {
                                    roomId: room.id,
                                    anchorIso: iso,
                                    currentIso: iso,
                                  };
                                  dragRef.current = nextDrag;
                                  setDragState(nextDrag);
                                }}
                                onClick={(e) => {
                                  const isKeyboard = e.detail === 0;
                                  const isTouch = lastPointerTypeRef.current === 'touch';
                                  if (!isKeyboard && !isTouch) return;
                                  const suggested = suggestStayRange(iso, roomReservations, 3);
                                  if (suggested) {
                                    onSelectRange(room.id, suggested.checkIn, suggested.checkOut);
                                  }
                                }}
                                className={`relative h-full shrink-0 border-r border-stone-100 transition-colors last:border-r-0 ${
                                  isFirstOfMonth ? 'border-l border-l-stone-200' : ''
                                } ${canStartHere ? 'cursor-pointer' : 'cursor-default'} ${
                                  isToday
                                    ? 'bg-emerald-50/35'
                                    : weekend
                                      ? 'bg-stone-50/80'
                                      : 'bg-white'
                                }`}
                              />
                            );
                          })}

                          {/* Pionowa linia dzisiejszej daty */}
                          {todayLineLeftPx !== null && (
                            <div
                              style={{ left: `${todayLineLeftPx}px` }}
                              className="pointer-events-none absolute inset-y-0 z-10 w-px -translate-x-1/2 bg-emerald-600/70"
                            />
                          )}

                          {/* Ghost bar: inteligentny podgląd sugerowanych / zaznaczanych dni */}
                          {rowPreview && ghostGeometry && ghostGeometry.visible && (
                            <div
                              style={{
                                left: `${ghostGeometry.left}px`,
                                width: `${ghostGeometry.width}px`,
                              }}
                              aria-hidden="true"
                              className={`pointer-events-none absolute top-2 bottom-2 z-20 flex flex-col justify-center overflow-hidden border border-dashed px-2 transition-[background-color,border-color] duration-100 sm:px-2.5 ${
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
                                        room,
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

                          {/* Paski rezerwacji w układzie półdniowym */}
                          {roomReservations.map((reservation) => {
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
                                room={room}
                                dailyRates={dailyRates}
                                geometry={geometry}
                                isDimmed={isDimmed}
                                onSelect={onSelectReservation}
                                onDragStart={handleBarDragStart}
                              />
                            );
                          })}

                          {/* Podgląd przenoszonego lub rozciąganego kafelka na żywo */}
                          {rowBarPreview &&
                            rowBarPreviewGeometry &&
                            rowBarPreviewGeometry.visible && (
                              <div
                                style={{
                                  left: `${rowBarPreviewGeometry.left}px`,
                                  width: `${rowBarPreviewGeometry.width}px`,
                                }}
                                aria-hidden="true"
                                className={`pointer-events-none absolute top-2 bottom-2 z-30 flex flex-col justify-center overflow-hidden rounded-md border px-2.5 shadow-md ${
                                  rowBarPreview.conflict
                                    ? 'border-red-400 bg-red-50/95 text-red-900 ring-2 ring-red-500/40'
                                    : 'border-emerald-700 bg-emerald-700/95 text-white ring-2 ring-emerald-700/35'
                                }`}
                              >
                                <span className="truncate text-xs font-semibold leading-tight">
                                  {rowBarPreview.conflict
                                    ? `Kolizja: ${rowBarPreview.conflict.guestName}`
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
