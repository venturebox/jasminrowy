import { Phone, Pin } from 'lucide-react';
import { memo, type KeyboardEvent, type PointerEvent } from 'react';
import {
  RESERVATION_STATUS_META,
  type DailyRatesMap,
  type Reservation,
  type RoomType,
} from '../types/schedule';
import type { BarDragMode } from '../utils/barDrag';
import type { BarGeometry } from '../utils/barGeometry';
import { isStayStarted } from '../utils/collision';
import { formatCurrencyPl, formatDatePl, formatNightsPl } from '../utils/dateUtils';
import { calculateStayPrice } from '../utils/pricing';

interface ReservationBarProps {
  reservation: Reservation;
  roomType: RoomType;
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

export const ReservationBar = memo(function ReservationBar({
  reservation,
  roomType,
  dailyRates,
  geometry,
  isDimmed = false,
  onSelect,
  onDragStart,
}: ReservationBarProps) {
  if (!geometry.visible) return null;

  const meta = RESERVATION_STATUS_META[reservation.status];
  const stayStarted = isStayStarted(reservation);
  const totalCost = calculateStayPrice(
    roomType,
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

  const cleanNotes = reservation.notes
    ? reservation.notes
        .split(' | ')
        .map((part) => part.trim())
        .filter((part) => part && !/Autopay:/i.test(part) && !/^Rezerwacja WWW/i.test(part))
        .join(' | ')
    : '';

  const tooltipLines = [
    `${reservation.guestName} (${meta.label})`,
    `${roomType.name}${reservation.unitLocked ? ' · Przypięty pokój' : ''}`,
    reservation.guestPhone ? `Tel: ${reservation.guestPhone}` : '',
    `${formatDatePl(reservation.checkIn)} – ${formatDatePl(reservation.checkOut)} (${formatNightsPl(geometry.nights)})`,
    `${reservation.guestsCount} os. · ${formatCurrencyPl(totalCost)}`,
    stayStarted
      ? 'Pobyt rozpoczęty — zmiana terminu zablokowana'
      : '',
    cleanNotes ? `Uwagi: ${cleanNotes}` : '',
  ].filter(Boolean);

  const isNarrowBar = geometry.width < 68;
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
      style={{
        left: `${geometry.left}px`,
        width: `${geometry.width}px`,
      }}
      className={`group/bar absolute top-1 bottom-1 z-10 flex cursor-grab flex-col justify-center border text-left select-none transition-[background-color,opacity] duration-150 hover:z-50 active:cursor-grabbing focus:z-50 focus:outline-none focus:ring-2 focus:ring-emerald-700/40 ${
        isNarrowBar ? 'px-1' : 'px-2 sm:px-2.5'
      } ${meta.barBg} ${meta.barBorder} ${meta.barText} ${radiusClass} ${
        isDimmed ? 'opacity-30' : 'opacity-100'
      }`}
    >
      {/* Tooltip wyświetlany od góry zlecenia */}
      {!isDimmed && (
        <div
          role="tooltip"
          className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1.5 hidden w-max max-w-[290px] -translate-x-1/2 rounded-lg border border-stone-700/70 bg-stone-900/95 px-3 py-2 text-[11px] leading-snug text-white shadow-xl group-hover/bar:block group-focus-within/bar:block"
        >
          {tooltipLines.map((line, i) => (
            <div key={i} className={i === 0 ? 'font-semibold' : 'text-stone-200'}>
              {line}
            </div>
          ))}
        </div>
      )}

      {/* Lewy uchwyt zmiany daty przyjazdu */}
      {!stayStarted && !geometry.clippedLeft && (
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

      <div className="flex min-w-0 flex-col justify-center overflow-hidden">
        <div
          className={`flex items-center gap-1 ${
            isNarrowBar ? 'justify-center' : 'justify-between'
          }`}
        >
          {!isNarrowBar && (
            <span className="truncate text-xs font-medium leading-tight">
              {reservation.guestName}
            </span>
          )}
          <span className="flex shrink-0 items-center gap-1">
            {reservation.source === 'website' && (
              <span
                title="Rezerwacja ze strony WWW"
                className="rounded bg-amber-400/90 px-1 py-0 text-[9px] font-bold tracking-tight text-stone-950"
              >
                WWW
              </span>
            )}
            {reservation.source === 'booking_com' && (
              <span
                title="Booking.com"
                className="rounded bg-black/15 px-1 py-0 text-[9px] font-bold tracking-tight"
              >
                B.com
              </span>
            )}
            {reservation.unitLocked && !isNarrowBar && (
              <Pin className="h-3 w-3 shrink-0 opacity-85" aria-label="Pokój przypięty" />
            )}
          </span>
        </div>

        {showMeta && (
          <span className="mt-0.5 flex items-center gap-1.5 truncate text-[10px] leading-tight opacity-75 tabular-nums">
            <span className="shrink-0">
              {formatNightsPl(geometry.nights)} · {reservation.guestsCount} os.
            </span>
            {reservation.guestPhone && geometry.width >= 165 && (
              <span className="inline-flex min-w-0 items-center gap-0.5 truncate">
                <Phone className="h-2.5 w-2.5 shrink-0 opacity-80" aria-hidden="true" />
                <span className="truncate">{reservation.guestPhone}</span>
              </span>
            )}
          </span>
        )}
      </div>

      {/* Prawy uchwyt zmiany daty wyjazdu */}
      {!stayStarted && !geometry.clippedRight && (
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
}, (prev, next) => (
  prev.reservation === next.reservation &&
  prev.roomType === next.roomType &&
  prev.dailyRates === next.dailyRates &&
  prev.isDimmed === next.isDimmed &&
  prev.onSelect === next.onSelect &&
  prev.onDragStart === next.onDragStart &&
  prev.geometry.visible === next.geometry.visible &&
  prev.geometry.left === next.geometry.left &&
  prev.geometry.width === next.geometry.width &&
  prev.geometry.nights === next.geometry.nights &&
  prev.geometry.clippedLeft === next.geometry.clippedLeft &&
  prev.geometry.clippedRight === next.geometry.clippedRight
));
