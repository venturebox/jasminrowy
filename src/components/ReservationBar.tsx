import { Phone } from 'lucide-react';
import type { KeyboardEvent, PointerEvent } from 'react';
import {
  RESERVATION_STATUS_META,
  type DailyRatesMap,
  type Reservation,
  type Room,
} from '../types/schedule';
import type { BarDragMode } from '../utils/barDrag';
import type { BarGeometry } from '../utils/barGeometry';
import { formatCurrencyPl, formatDatePl, formatNightsPl } from '../utils/dateUtils';
import { calculateStayPrice } from '../utils/pricing';

interface ReservationBarProps {
  reservation: Reservation;
  room: Room;
  dailyRates?: DailyRatesMap;
  geometry: BarGeometry;
  isDimmed?: boolean;
  onSelect: (reservation: Reservation) => void;
  onDragStart: (
    reservation: Reservation,
    mode: BarDragMode,
    clientX: number,
    clientY: number,
  ) => void;
}

export function ReservationBar({
  reservation,
  room,
  dailyRates,
  geometry,
  isDimmed = false,
  onSelect,
  onDragStart,
}: ReservationBarProps) {
  if (!geometry.visible) return null;

  const meta = RESERVATION_STATUS_META[reservation.status];
  const totalCost = calculateStayPrice(
    room,
    reservation.checkIn,
    reservation.checkOut,
    dailyRates,
  ).total;

  const radiusClass =
    geometry.clippedLeft && geometry.clippedRight
      ? 'rounded-none'
      : geometry.clippedLeft
        ? 'rounded-r-md rounded-l-none'
        : geometry.clippedRight
          ? 'rounded-l-md rounded-r-none'
          : 'rounded-md';

  const tooltip = [
    `${reservation.guestName} (${meta.label})`,
    reservation.guestPhone ? `Tel: ${reservation.guestPhone}` : '',
    `${formatDatePl(reservation.checkIn)} – ${formatDatePl(reservation.checkOut)} (${formatNightsPl(geometry.nights)})`,
    `${reservation.guestsCount} os. · ${formatCurrencyPl(totalCost)}`,
    'Przeciągnij, aby zmienić termin lub pokój • Złap krawędź, aby zmienić długość',
    reservation.notes ? `Uwagi: ${reservation.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const showMeta = geometry.width >= 104;

  const handleBodyPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (e.pointerType === 'touch') return;
    if (e.button !== 0) return;
    e.preventDefault();
    onDragStart(reservation, 'move', e.clientX, e.clientY);
  };

  const handleResizePointerDown = (
    e: PointerEvent<HTMLDivElement>,
    mode: 'resize-start' | 'resize-end',
  ) => {
    e.stopPropagation();
    if (e.pointerType === 'touch') return;
    if (e.button !== 0) return;
    e.preventDefault();
    onDragStart(reservation, mode, e.clientX, e.clientY);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(reservation);
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onPointerDown={handleBodyPointerDown}
      onClick={(e) => {
        e.stopPropagation();
        // Kliknięcia myszką bez przeciągnięcia obsługuje pointerup w ScheduleGrid;
        // tutaj obsługujemy wyłącznie dotyk (touch)
        if (e.detail === 0) return;
        if ('pointerType' in e.nativeEvent && (e.nativeEvent as globalThis.PointerEvent).pointerType === 'touch') {
          onSelect(reservation);
        }
      }}
      onKeyDown={handleKeyDown}
      title={tooltip}
      style={{
        left: `${geometry.left}px`,
        width: `${geometry.width}px`,
      }}
      className={`group/bar absolute top-2 bottom-2 z-10 flex cursor-grab flex-col justify-center overflow-hidden border px-2.5 text-left select-none transition-[background-color,opacity] duration-150 active:cursor-grabbing focus:z-20 focus:outline-none focus:ring-2 focus:ring-emerald-700/40 sm:px-3 ${meta.barBg} ${meta.barBorder} ${meta.barText} ${radiusClass} ${
        isDimmed ? 'opacity-30' : 'opacity-100'
      }`}
    >
      {/* Lewy uchwyt zmiany daty przyjazdu */}
      {!geometry.clippedLeft && (
        <div
          role="presentation"
          aria-label="Zmień datę przyjazdu"
          onPointerDown={(e) => handleResizePointerDown(e, 'resize-start')}
          onClick={(e) => e.stopPropagation()}
          className="group/handle absolute inset-y-0 left-0 z-20 flex w-2.5 cursor-ew-resize items-center justify-center"
        >
          <span className="h-5 w-0.5 rounded-full bg-current opacity-0 transition-opacity group-hover/bar:opacity-45 group-hover/handle:opacity-90" />
        </div>
      )}

      <span className="truncate text-xs font-medium leading-tight">
        {reservation.guestName}
      </span>

      {showMeta && (
        <span className="mt-0.5 truncate text-[11px] leading-tight opacity-75 tabular-nums">
          {formatNightsPl(geometry.nights)} · {reservation.guestsCount} os.
        </span>
      )}

      {showMeta && reservation.guestPhone && (
        <span className="mt-0.5 flex items-center gap-1 truncate text-[10px] leading-tight opacity-75 tabular-nums">
          <Phone className="h-2.5 w-2.5 shrink-0 opacity-80" aria-hidden="true" />
          <span className="truncate">{reservation.guestPhone}</span>
        </span>
      )}

      {/* Prawy uchwyt zmiany daty wyjazdu */}
      {!geometry.clippedRight && (
        <div
          role="presentation"
          aria-label="Zmień datę wyjazdu"
          onPointerDown={(e) => handleResizePointerDown(e, 'resize-end')}
          onClick={(e) => e.stopPropagation()}
          className="group/handle absolute inset-y-0 right-0 z-20 flex w-2.5 cursor-ew-resize items-center justify-center"
        >
          <span className="h-5 w-0.5 rounded-full bg-current opacity-0 transition-opacity group-hover/bar:opacity-45 group-hover/handle:opacity-90" />
        </div>
      )}
    </div>
  );
}
