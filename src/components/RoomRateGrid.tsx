import { ChevronLeft, ChevronRight, RotateCcw, X } from 'lucide-react';
import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import type { DailyRatesMap, RoomType } from '../types/schedule';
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
import { getNightPrice } from '../utils/pricing';
import type { RoomTypeGroup } from '../utils/roomGrouping';

interface RoomRateGridProps {
  roomTypeGroups: RoomTypeGroup[];
  selectedGroupKey: string;
  activeMonthIso: string;
  dailyRates: DailyRatesMap;
  onShiftMonth: (deltaMonths: number) => void;
  onSetRateRange: (
    roomTypeId: string,
    startIso: string,
    endIsoInclusive: string,
    price: number | null,
  ) => void;
  onEditRoomType: (roomType: RoomType) => void;
}

interface RateDragState {
  roomId: string;
  anchorIso: string;
  currentIso: string;
}

interface RateEditTarget {
  room: RoomType;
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

export function RoomRateGrid({
  roomTypeGroups,
  selectedGroupKey,
  activeMonthIso,
  dailyRates,
  onShiftMonth,
  onSetRateRange,
  onEditRoomType,
}: RoomRateGridProps) {
  const isCompact = useIsCompactViewport();
  const dayWidth = isCompact ? 48 : 54;
  const roomColWidth = isCompact ? 132 : 228;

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

  const roomById = useMemo(() => {
    const map = new Map<string, RoomType>();
    for (const g of roomTypeGroups) {
      for (const r of g.roomTypes) map.set(r.id, r);
    }
    return map;
  }, [roomTypeGroups]);

  const [dragState, setDragState] = useState<RateDragState | null>(null);
  const dragRef = useRef<RateDragState | null>(null);
  const lastPointerTypeRef = useRef<string>('mouse');

  const [editTarget, setEditTarget] = useState<RateEditTarget | null>(null);
  const [priceInput, setPriceInput] = useState('');
  const priceInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    dragRef.current = dragState;
  }, [dragState]);

  const openEditorForRange = (room: RoomType, aIso: string, bIso: string) => {
    const startIso = aIso <= bIso ? aIso : bIso;
    const endIso = aIso <= bIso ? bIso : aIso;
    const current = getNightPrice(room, startIso, dailyRates);
    setEditTarget({ room, startIso, endIso });
    setPriceInput(String(current.price));
  };

  // Finalizacja przeciągania zakresu cen
  useEffect(() => {
    if (!dragState) return;

    const handlePointerUp = () => {
      const active = dragRef.current;
      dragRef.current = null;
      setDragState(null);
      if (!active) return;
      const room = roomById.get(active.roomId);
      if (!room) return;
      openEditorForRange(room, active.anchorIso, active.currentIso);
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
  }, [dragState !== null, roomById, dailyRates]);

  // Autofokus i Escape w modalu edycji ceny
  useEffect(() => {
    if (!editTarget) return;
    const raf = requestAnimationFrame(() => {
      priceInputRef.current?.focus();
      priceInputRef.current?.select();
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditTarget(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [editTarget]);

  const activeDragRange = useMemo(() => {
    if (!dragState) return null;
    const startIso =
      dragState.anchorIso <= dragState.currentIso
        ? dragState.anchorIso
        : dragState.currentIso;
    const endIso =
      dragState.anchorIso <= dragState.currentIso
        ? dragState.currentIso
        : dragState.anchorIso;
    return { roomId: dragState.roomId, startIso, endIso };
  }, [dragState]);

  const handleSavePrice = (e: FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    const parsed = Math.round(Number(priceInput));
    if (!Number.isFinite(parsed) || parsed < 1) return;
    const valueToSave =
      parsed === editTarget.room.pricePerNight ? null : parsed;
    onSetRateRange(
      editTarget.room.id,
      editTarget.startIso,
      editTarget.endIso,
      valueToSave,
    );
    setEditTarget(null);
  };

  const handleResetToBase = () => {
    if (!editTarget) return;
    onSetRateRange(editTarget.room.id, editTarget.startIso, editTarget.endIso, null);
    setEditTarget(null);
  };

  const selectedDaysCount = editTarget
    ? diffDays(editTarget.startIso, editTarget.endIso) + 1
    : 0;

  return (
    <>
      <div
        className={`schedule-scroll relative flex-1 overflow-auto bg-white pb-32 sm:pb-6 ${
          dragState ? 'select-none' : ''
        }`}
      >
        <div
          style={{ minWidth: `${roomColWidth + timelineWidth}px` }}
          className="relative"
        >
          {/* Sticky nagłówek osi X */}
          <div className="sticky top-0 z-30 flex border-b border-stone-200 bg-white">
            {/* Lewy narożnik */}
            <div
              style={{ width: `${roomColWidth}px` }}
              className="sticky left-0 z-40 flex shrink-0 flex-col justify-end border-r border-stone-200 bg-stone-50 px-3 py-2 sm:px-4"
            >
              <span className="text-[11px] font-medium uppercase tracking-wider text-stone-500">
                Cennik (zł / noc)
              </span>
            </div>

            {/* Prawy nagłówek: miesiąc ze strzałkami + dni */}
            <div style={{ width: `${timelineWidth}px` }} className="relative shrink-0">
              <div className="relative flex h-8 items-stretch border-b border-stone-200 bg-stone-50/90">
                <button
                  type="button"
                  onClick={() => onShiftMonth(-1)}
                  aria-label="Poprzedni miesiąc"
                  style={{ left: `${roomColWidth}px` }}
                  className="sticky z-30 -mr-8 flex w-8 shrink-0 items-center justify-center border-r border-stone-200 bg-stone-50/95 text-stone-600 transition hover:bg-stone-200/70 hover:text-stone-900"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <div className="flex flex-1 items-center px-3 text-xs font-medium text-stone-700">
                  <span
                    style={{ left: `${roomColWidth + 42}px` }}
                    className="sticky flex items-center gap-3 whitespace-nowrap"
                  >
                    <span>{activeMonthLabel}</span>
                    <span className="hidden text-[11px] font-normal text-stone-400 sm:inline">
                      Kliknij dzień lub przeciągnij zakres, aby ustawić cenę
                    </span>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onShiftMonth(1)}
                  aria-label="Następny miesiąc"
                  className="sticky right-0 z-30 -ml-8 flex w-8 shrink-0 items-center justify-center border-l border-stone-200 bg-stone-50/95 text-stone-600 transition hover:bg-stone-200/70 hover:text-stone-900"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="flex">
                {dates.map((iso) => {
                  const isToday = iso === today;
                  const weekend = isWeekend(iso);
                  const inSelection =
                    activeDragRange !== null &&
                    iso >= activeDragRange.startIso &&
                    iso <= activeDragRange.endIso;

                  return (
                    <div
                      key={iso}
                      style={{ width: `${dayWidth}px` }}
                      className={`flex shrink-0 flex-col items-center justify-center border-r border-stone-100 py-1.5 text-center transition-colors last:border-r-0 ${
                        inSelection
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
                          inSelection || isToday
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
                            : inSelection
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

          {/* Wiersze pokoi z cenami dziennymi */}
          <div className="divide-y divide-stone-200 border-b border-stone-200">
            {visibleGroups.map((group) => (
              <Fragment key={group.key}>
                <div className="flex h-8 bg-stone-50/90">
                  <div
                    style={{ width: `${roomColWidth}px` }}
                    className="sticky left-0 z-20 flex shrink-0 items-center justify-between border-r border-stone-200 bg-stone-50 px-3 sm:px-4"
                  >
                    <span className="truncate text-[11px] font-semibold uppercase tracking-wider text-stone-600">
                      {group.label}
                    </span>
                    <span className="text-[11px] font-medium text-stone-400 tabular-nums">
                      {group.roomTypes.length}
                    </span>
                  </div>
                  <div
                    style={{ width: `${timelineWidth}px` }}
                    className="shrink-0 bg-stone-50/60"
                  />
                </div>

                {group.roomTypes.map((room) => (
                  <div key={room.id} className="flex h-14">
                    {/* Przypięta lewa kolumna pokoju */}
                    <button
                      type="button"
                      onClick={() => onEditRoomType(room)}
                      style={{ width: `${roomColWidth}px` }}
                      title={`Edytuj ${room.name}`}
                      className="sticky left-0 z-20 flex shrink-0 flex-col justify-center border-r border-stone-200 bg-white px-3 text-left transition hover:bg-stone-50 sm:px-4"
                    >
                      <span className="truncate text-xs font-medium text-stone-900 sm:text-sm">
                        {room.name}
                      </span>
                      <span className="mt-0.5 truncate text-[11px] text-stone-500 tabular-nums">
                        Baza: <strong className="font-medium text-stone-700">{formatCurrencyPl(room.pricePerNight)}</strong>
                      </span>
                    </button>

                    {/* Komórki cen per dzień */}
                    <div
                      style={{ width: `${timelineWidth}px` }}
                      className="flex shrink-0"
                    >
                      {dates.map((iso) => {
                        const info = getNightPrice(room, iso, dailyRates);
                        const weekend = isWeekend(iso);
                        const isSelected =
                          activeDragRange !== null &&
                          activeDragRange.roomId === room.id &&
                          iso >= activeDragRange.startIso &&
                          iso <= activeDragRange.endIso;

                        const cellTone = isSelected
                          ? 'bg-emerald-100/90 text-emerald-950 font-semibold ring-1 ring-inset ring-emerald-600'
                          : info.isOverride && info.diffFromBase > 0
                            ? 'bg-emerald-50/90 text-emerald-900 font-semibold hover:bg-emerald-100/70'
                            : info.isOverride && info.diffFromBase < 0
                              ? 'bg-amber-50/90 text-amber-900 font-semibold hover:bg-amber-100/70'
                              : weekend
                                ? 'bg-stone-50/80 text-stone-700 hover:bg-stone-100'
                                : 'bg-white text-stone-600 hover:bg-stone-50';

                        return (
                          <button
                            key={iso}
                            type="button"
                            style={{ width: `${dayWidth}px` }}
                            aria-label={`Cena ${room.name} dnia ${iso}: ${info.price} zł`}
                            title={`${room.name} · ${formatDatePl(iso)}: ${formatCurrencyPl(info.price)}${info.isOverride ? ` (baza: ${formatCurrencyPl(room.pricePerNight)})` : ''}`}
                            onPointerDown={(e) => {
                              lastPointerTypeRef.current = e.pointerType;
                              if (e.pointerType === 'touch' || e.button !== 0) return;
                              e.preventDefault();
                              const next: RateDragState = {
                                roomId: room.id,
                                anchorIso: iso,
                                currentIso: iso,
                              };
                              dragRef.current = next;
                              setDragState(next);
                            }}
                            onPointerEnter={() => {
                              if (dragRef.current && dragRef.current.roomId === room.id) {
                                setDragState((prev) =>
                                  prev ? { ...prev, currentIso: iso } : null,
                                );
                              }
                            }}
                            onClick={(e) => {
                              const isKeyboard = e.detail === 0;
                              const isTouch = lastPointerTypeRef.current === 'touch';
                              if (!isKeyboard && !isTouch) return;
                              openEditorForRange(room, iso, iso);
                            }}
                            className={`flex h-full shrink-0 flex-col items-center justify-center border-r border-stone-100 text-xs tabular-nums transition-colors last:border-r-0 ${cellTone}`}
                          >
                            <span>{info.price}</span>
                            {info.isOverride && (
                              <span className="text-[9px] font-normal opacity-75">
                                {info.diffFromBase > 0
                                  ? `+${info.diffFromBase}`
                                  : info.diffFromBase}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </Fragment>
            ))}
          </div>
        </div>
      </div>

      {/* Kompaktowy modal ustawiania ceny dla dnia lub zakresu */}
      {editTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/35 p-4"
          onClick={() => setEditTarget(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="rate-edit-title"
        >
          <div
            className="w-full max-w-sm overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-3.5">
              <div className="min-w-0">
                <h2
                  id="rate-edit-title"
                  className="truncate text-sm font-semibold text-stone-900"
                >
                  Ustaw cenę za noc
                </h2>
                <p className="mt-0.5 truncate text-xs text-stone-500 tabular-nums">
                  {editTarget.room.name} ·{' '}
                  {editTarget.startIso === editTarget.endIso
                    ? formatDatePl(editTarget.startIso)
                    : `${formatDatePl(editTarget.startIso)} – ${formatDatePl(editTarget.endIso)} (${formatNightsPl(selectedDaysCount)})`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                aria-label="Zamknij"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSavePrice} className="space-y-4 px-5 py-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label
                    htmlFor="rate-price-input"
                    className="font-medium text-stone-700"
                  >
                    Stawka za noc (zł)
                  </label>
                  <span className="text-stone-400 tabular-nums">
                    Baza: {formatCurrencyPl(editTarget.room.pricePerNight)}
                  </span>
                </div>
                <input
                  ref={priceInputRef}
                  id="rate-price-input"
                  type="number"
                  min={1}
                  step={1}
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  className="h-10 w-full rounded-lg border border-stone-300 px-3 text-base font-semibold text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>

              {/* Szybkie presety względem ceny bazowej */}
              <div className="grid grid-cols-4 gap-1.5 tabular-nums">
                {[
                  { label: '-10%', mult: 0.9 },
                  { label: 'Bazowa', mult: 1 },
                  { label: '+20%', mult: 1.2 },
                  { label: '+50%', mult: 1.5 },
                ].map(({ label, mult }) => {
                  const presetVal = Math.round(editTarget.room.pricePerNight * mult);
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

              <div className="flex items-center justify-between border-t border-stone-100 pt-3">
                <button
                  type="button"
                  onClick={handleResetToBase}
                  className="inline-flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-stone-500 transition hover:bg-stone-100 hover:text-stone-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Przywróć bazową
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditTarget(null)}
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
          </div>
        </div>
      )}
    </>
  );
}
