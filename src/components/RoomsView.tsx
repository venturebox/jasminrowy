import { ChevronRight, Images } from 'lucide-react';
import { Fragment, useMemo } from 'react';
import {
  getAmenityLabel,
  type CustomAmenity,
  type Reservation,
  type RoomType,
  type Unit,
} from '../types/schedule';
import { activeUnitsOfType } from '../utils/availability';
import {
  formatCurrencyPl,
  formatMonthYear,
  getYearMonth,
} from '../utils/dateUtils';
import { calculateMonthlyOccupancy } from '../utils/occupancy';
import type { RoomTypeGroup } from '../utils/roomGrouping';

interface RoomsViewProps {
  roomTypeGroups: RoomTypeGroup[];
  selectedGroupKey: string;
  units: Unit[];
  reservations: Reservation[];
  customAmenities: CustomAmenity[];
  activeMonthIso: string;
  onEditRoomType: (roomType: RoomType) => void;
  onOpenGallery: () => void;
}

export function RoomsView({
  roomTypeGroups,
  selectedGroupKey,
  units,
  reservations,
  customAmenities,
  activeMonthIso,
  onEditRoomType,
  onOpenGallery,
}: RoomsViewProps) {
  const { year: activeYear, month: activeMonth } = useMemo(
    () => getYearMonth(activeMonthIso),
    [activeMonthIso],
  );
  const activeMonthLabel = useMemo(
    () => formatMonthYear(activeMonthIso),
    [activeMonthIso],
  );

  const visibleGroups = useMemo(
    () =>
      selectedGroupKey === 'all'
        ? roomTypeGroups
        : roomTypeGroups.filter((g) => g.key === selectedGroupKey),
    [roomTypeGroups, selectedGroupKey],
  );

  const reservationsByType = useMemo(() => {
    const map = new Map<string, Reservation[]>();
    for (const res of reservations) {
      const list = map.get(res.roomTypeId) ?? [];
      list.push(res);
      map.set(res.roomTypeId, list);
    }
    return map;
  }, [reservations]);

  const unitsByType = useMemo(() => {
    const map = new Map<string, Unit[]>();
    for (const unit of units) {
      const list = map.get(unit.roomTypeId) ?? [];
      list.push(unit);
      map.set(unit.roomTypeId, list);
    }
    return map;
  }, [units]);

  return (
    <div className="schedule-scroll flex-1 overflow-auto bg-stone-50 pb-28 sm:pb-8">
      <div className="mx-auto max-w-6xl space-y-4 px-4 pt-4 sm:px-6">
        {/* Informacja o wspólnej galerii obiektu */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3">
          <div className="flex items-center gap-2.5 text-xs text-stone-600">
            <Images className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              Zdjęcia obiektu są wspólne dla wszystkich typów i znajdują się w zakładce{' '}
              <strong className="font-semibold text-stone-900">Galeria</strong>.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenGallery}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-3 text-xs font-medium text-stone-800 transition hover:border-amber-500 hover:bg-white"
          >
            Przejdź do galerii
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Listing typów pokoi */}
        <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
          <div className="hidden grid-cols-[minmax(220px,1.5fr)_90px_110px_minmax(180px,1.1fr)_auto] items-center gap-4 border-b border-stone-200 bg-stone-100/80 px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500 sm:grid">
            <span>Typ pokoju i jednostki</span>
            <span>Pojemność</span>
            <span>Cena / noc</span>
            <span>Obłożenie · {activeMonthLabel}</span>
            <span className="text-right">Akcja</span>
          </div>

          <div className="divide-y divide-stone-200">
            {visibleGroups.map((group) => (
              <Fragment key={group.key}>
                <div className="flex items-center justify-between bg-stone-50 px-4 py-1.5 sm:px-5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-600">
                    {group.label}
                  </span>
                  <span className="text-[11px] font-medium text-stone-400 tabular-nums">
                    {group.roomTypes.length}
                  </span>
                </div>

                {group.roomTypes.map((roomType) => {
                  const typeUnits = unitsByType.get(roomType.id) ?? [];
                  const activeCount = activeUnitsOfType(roomType.id, units).length;
                  const typeRes = reservationsByType.get(roomType.id) ?? [];
                  const occupancy = calculateMonthlyOccupancy(
                    typeRes,
                    activeCount,
                    activeYear,
                    activeMonth,
                  );

                  const barColor =
                    occupancy.percent >= 70
                      ? 'bg-emerald-600'
                      : occupancy.percent >= 36
                        ? 'bg-emerald-500'
                        : occupancy.percent >= 21
                          ? 'bg-amber-500'
                          : occupancy.percent > 0
                            ? 'bg-rose-500'
                            : 'bg-stone-200';
                  const textColor =
                    occupancy.percent >= 70
                      ? 'text-emerald-800'
                      : occupancy.percent >= 36
                        ? 'text-emerald-700'
                        : occupancy.percent >= 21
                          ? 'text-amber-700'
                          : occupancy.percent > 0
                            ? 'text-rose-700'
                            : 'text-stone-400';

                  return (
                    <div
                      key={roomType.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => onEditRoomType(roomType)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onEditRoomType(roomType);
                        }
                      }}
                      className="grid cursor-pointer grid-cols-1 items-center gap-3 px-4 py-4 transition-colors hover:bg-stone-50/90 focus:bg-stone-50 focus:outline-none sm:grid-cols-[minmax(220px,1.5fr)_90px_110px_minmax(180px,1.1fr)_auto] sm:gap-4 sm:px-5"
                    >
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-stone-900">
                            {roomType.name}
                          </span>
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 tabular-nums">
                            {activeCount} z {typeUnits.length} aktywnych
                          </span>
                          {roomType.beds24RoomId && (
                            <span className="rounded border border-stone-200 bg-stone-50 px-1.5 py-0.5 text-[10px] font-mono text-stone-600">
                              Beds24 #{roomType.beds24RoomId}
                            </span>
                          )}
                        </div>

                        {roomType.shortDescription && (
                          <p className="line-clamp-1 text-xs text-stone-500">
                            {roomType.shortDescription}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-1.5">
                          {typeUnits.map((unit) => (
                            <span
                              key={unit.id}
                              className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[11px] font-medium tabular-nums ${
                                unit.active
                                  ? 'border-stone-200 bg-stone-50 text-stone-800'
                                  : 'border-stone-200 bg-stone-100 text-stone-400 line-through'
                              }`}
                            >
                              Nr {unit.label}
                            </span>
                          ))}
                          {roomType.amenities.slice(0, 4).map((key) => (
                            <span
                              key={key}
                              className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] text-stone-600"
                            >
                              {getAmenityLabel(key, customAmenities)}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="text-xs text-stone-700 tabular-nums">
                        do {roomType.capacity} os. · {roomType.areaSqm} m²
                      </div>

                      <div className="text-sm font-semibold text-stone-900 tabular-nums">
                        {formatCurrencyPl(roomType.pricePerNight)}
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-stone-100">
                          <div
                            style={{ width: `${occupancy.percent}%` }}
                            className={`h-full rounded-full transition-[width] duration-300 ${barColor}`}
                          />
                        </div>
                        <span
                          className={`w-9 shrink-0 text-right text-xs font-semibold tabular-nums ${textColor}`}
                        >
                          {occupancy.percent}%
                        </span>
                      </div>

                      <div className="flex justify-end">
                        <span className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700">
                          Edytuj
                          <ChevronRight className="h-3.5 w-3.5 text-stone-400" />
                        </span>
                      </div>
                    </div>
                  );
                })}
              </Fragment>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
