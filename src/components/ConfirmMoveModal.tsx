import { AlertTriangle, ArrowRight, X } from 'lucide-react';
import { useEffect } from 'react';
import type { DailyRatesMap, Reservation, RoomType, Unit } from '../types/schedule';
import type { BarDragMode } from '../utils/barDrag';
import {
  diffDays,
  formatCurrencyPl,
  formatDatePl,
  formatNightsPl,
} from '../utils/dateUtils';
import { calculateStayPrice } from '../utils/pricing';

export interface PendingBarChange {
  mode: BarDragMode;
  reservation: Reservation;
  nextRoomTypeId: string;
  nextUnitId: string | null;
  nextUnitLocked: boolean;
  nextCheckIn: string;
  nextCheckOut: string;
}

interface ConfirmMoveModalProps {
  pending: PendingBarChange | null;
  roomTypes: RoomType[];
  units: Unit[];
  dailyRates?: DailyRatesMap;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmMoveModal({
  pending,
  roomTypes,
  units,
  dailyRates,
  onCancel,
  onConfirm,
}: ConfirmMoveModalProps) {
  useEffect(() => {
    if (!pending) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCancel();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        onConfirm();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pending, onCancel, onConfirm]);

  if (!pending) return null;

  const { mode, reservation, nextRoomTypeId, nextUnitId, nextCheckIn, nextCheckOut } = pending;
  const oldType = roomTypes.find((r) => r.id === reservation.roomTypeId);
  const newType = roomTypes.find((r) => r.id === nextRoomTypeId);
  const oldUnit = units.find((u) => u.id === reservation.unitId);
  const newUnit = units.find((u) => u.id === nextUnitId);

  const oldLabel = oldType ? `${oldType.name}${oldUnit ? ` · nr ${oldUnit.label}` : ''}` : reservation.roomTypeId;
  const newLabel = newType ? `${newType.name}${newUnit ? ` · nr ${newUnit.label}` : ''}` : nextRoomTypeId;

  const oldNights = diffDays(reservation.checkIn, reservation.checkOut);
  const newNights = diffDays(nextCheckIn, nextCheckOut);

  const oldPrice = calculateStayPrice(
    oldType,
    reservation.checkIn,
    reservation.checkOut,
    dailyRates,
  ).total;
  const newPrice = calculateStayPrice(
    newType,
    nextCheckIn,
    nextCheckOut,
    dailyRates,
  ).total;
  const priceDiff = newPrice - oldPrice;

  const roomChanged =
    reservation.roomTypeId !== nextRoomTypeId || reservation.unitId !== nextUnitId;
  const datesChanged =
    reservation.checkIn !== nextCheckIn || reservation.checkOut !== nextCheckOut;
  const capacityWarning =
    newType && reservation.guestsCount > newType.capacity
      ? `Liczba gości (${reservation.guestsCount} os.) przekracza standardową pojemność typu „${newType.name}” (${newType.capacity} os.).`
      : null;

  const title =
    mode === 'move'
      ? roomChanged
        ? 'Potwierdź przeniesienie rezerwacji'
        : 'Potwierdź zmianę terminu'
      : 'Potwierdź zmianę długości pobytu';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/35 p-4"
      onClick={onCancel}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-move-title"
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Nagłówek */}
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-3.5">
          <div>
            <h2
              id="confirm-move-title"
              className="text-base font-semibold text-stone-900"
            >
              {title}
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              Gość: <span className="font-medium text-stone-800">{reservation.guestName}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Anuluj"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Porównanie Przed -> Po */}
        <div className="space-y-3.5 px-5 py-4 text-sm">
          {capacityWarning && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>{capacityWarning}</span>
            </div>
          )}

          {/* Pokój */}
          <div className="rounded-lg border border-stone-200 bg-stone-50/70 px-3.5 py-2.5">
            <div className="text-[11px] font-medium uppercase tracking-wider text-stone-400">
              Pokój
            </div>
            {roomChanged ? (
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
                <span className="text-stone-500 line-through">
                  {oldLabel}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-stone-400" />
                <span className="font-semibold text-emerald-800">
                  {newLabel}
                </span>
              </div>
            ) : (
              <div className="mt-1 text-xs font-medium text-stone-800">
                {newLabel}
              </div>
            )}
          </div>

          {/* Termin i liczba nocy */}
          <div className="rounded-lg border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 tabular-nums">
            <div className="text-[11px] font-medium uppercase tracking-wider text-stone-400">
              Termin pobytu
            </div>
            {datesChanged ? (
              <div className="mt-1.5 space-y-1 text-xs">
                <div className="flex items-center justify-between text-stone-500">
                  <span>Przed:</span>
                  <span className="line-through">
                    {formatDatePl(reservation.checkIn)} – {formatDatePl(reservation.checkOut)} ({formatNightsPl(oldNights)})
                  </span>
                </div>
                <div className="flex items-center justify-between font-semibold text-stone-900">
                  <span className="text-emerald-700">Po:</span>
                  <span>
                    {formatDatePl(nextCheckIn)} – {formatDatePl(nextCheckOut)} ({formatNightsPl(newNights)})
                  </span>
                </div>
              </div>
            ) : (
              <div className="mt-1 text-xs font-medium text-stone-800">
                {formatDatePl(nextCheckIn)} – {formatDatePl(nextCheckOut)} ({formatNightsPl(newNights)})
              </div>
            )}
          </div>

          {/* Koszt i różnica kwoty */}
          <div className="flex items-center justify-between border-t border-stone-100 pt-3 text-xs tabular-nums">
            <span className="text-stone-500">Koszt pobytu</span>
            <div className="flex items-center gap-1.5">
              {priceDiff !== 0 ? (
                <>
                  <span className="text-stone-400 line-through">
                    {formatCurrencyPl(oldPrice)}
                  </span>
                  <ArrowRight className="h-3 w-3 text-stone-400" />
                  <span className="font-semibold text-stone-900">
                    {formatCurrencyPl(newPrice)}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                      priceDiff > 0
                        ? 'bg-emerald-50 text-emerald-800'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {priceDiff > 0 ? `+${formatCurrencyPl(priceDiff)}` : `-${formatCurrencyPl(Math.abs(priceDiff))}`}
                  </span>
                </>
              ) : (
                <span className="font-semibold text-stone-900">
                  {formatCurrencyPl(newPrice)} (bez zmian)
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Akcje */}
        <div className="flex items-center justify-end gap-2 border-t border-stone-200 bg-stone-50/70 px-5 py-3">
          <button
            type="button"
            onClick={onCancel}
            className="h-9 rounded-lg border border-stone-200 bg-white px-4 text-sm font-medium text-stone-700 transition hover:bg-stone-50"
          >
            Anuluj
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-9 rounded-lg bg-emerald-700 px-4 text-sm font-medium text-white transition hover:bg-emerald-800"
          >
            Potwierdź zmianę
          </button>
        </div>
      </div>
    </div>
  );
}
