import { ChevronRight } from 'lucide-react';
import { Fragment, useMemo } from 'react';
import type { Reservation, Room } from '../types/schedule';
import {
  formatCurrencyPl,
  formatMonthYear,
  getYearMonth,
} from '../utils/dateUtils';
import { calculateRoomMonthlyOccupancy } from '../utils/occupancy';
import type { RoomGroup } from '../utils/roomGrouping';

interface RoomsViewProps {
  roomGroups: RoomGroup[];
  selectedGroupKey: string;
  reservations: Reservation[];
  activeMonthIso: string;
  onEditRoom: (room: Room) => void;
}

export function RoomsView({
  roomGroups,
  selectedGroupKey,
  reservations,
  activeMonthIso,
  onEditRoom,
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
        ? roomGroups
        : roomGroups.filter((g) => g.key === selectedGroupKey),
    [roomGroups, selectedGroupKey],
  );

  const reservationsByRoom = useMemo(() => {
    const map = new Map<string, Reservation[]>();
    for (const res of reservations) {
      const list = map.get(res.roomId) ?? [];
      list.push(res);
      map.set(res.roomId, list);
    }
    return map;
  }, [reservations]);

  return (
    <div className="schedule-scroll flex-1 overflow-auto bg-white pb-28 sm:pb-6">
      {/* Nagłówek tabeli (desktop) */}
      <div className="sticky top-0 z-10 hidden grid-cols-[minmax(200px,1.3fr)_110px_110px_minmax(180px,1.2fr)_auto] items-center gap-4 border-b border-stone-200 bg-stone-50 px-6 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-stone-500 sm:grid">
        <span>Pokój</span>
        <span>Pojemność</span>
        <span>Cena / noc</span>
        <span>Obłożenie · {activeMonthLabel}</span>
        <span className="text-right">Akcja</span>
      </div>

      <div className="divide-y divide-stone-200 border-b border-stone-200">
        {visibleGroups.map((group) => (
          <Fragment key={group.key}>
            <div className="flex items-center justify-between bg-stone-50/90 px-4 py-1.5 sm:px-6">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-600">
                {group.label}
              </span>
              <span className="text-[11px] font-medium text-stone-400 tabular-nums">
                {group.rooms.length}
              </span>
            </div>

            {group.rooms.map((room) => {
              const roomRes = reservationsByRoom.get(room.id) ?? [];
              const occupancy = calculateRoomMonthlyOccupancy(
                roomRes,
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
                  key={room.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onEditRoom(room)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onEditRoom(room);
                    }
                  }}
                  className="grid cursor-pointer grid-cols-1 items-center gap-2.5 px-4 py-3.5 transition-colors hover:bg-stone-50/90 focus:bg-stone-50 focus:outline-none sm:grid-cols-[minmax(200px,1.3fr)_110px_110px_minmax(180px,1.2fr)_auto] sm:gap-4 sm:px-6"
                >
                  {/* Nazwa + piętro */}
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-stone-900">
                      {room.name}
                    </div>
                    <div className="mt-0.5 text-xs text-stone-500">
                      {room.floor}
                      <span className="sm:hidden">
                        {' '}
                        · {room.capacity} os. · {formatCurrencyPl(room.pricePerNight)}/noc
                      </span>
                    </div>
                  </div>

                  {/* Pojemność */}
                  <div className="hidden text-xs font-medium text-stone-700 tabular-nums sm:block">
                    {room.capacity} os.
                  </div>

                  {/* Cena */}
                  <div className="hidden text-xs font-semibold text-stone-900 tabular-nums sm:block">
                    {formatCurrencyPl(room.pricePerNight)}
                  </div>

                  {/* Obłożenie miesięczne */}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <div
                        role="progressbar"
                        aria-label={`Obłożenie ${room.name} w miesiącu ${activeMonthLabel}`}
                        aria-valuenow={occupancy.percent}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="h-2 flex-1 overflow-hidden rounded-full bg-stone-100"
                      >
                        <div
                          style={{ width: `${occupancy.percent}%` }}
                          className={`h-full rounded-full transition-[width] duration-300 ease-out ${barColor}`}
                        />
                      </div>
                      <span
                        className={`w-9 shrink-0 text-right text-xs font-semibold tabular-nums ${textColor}`}
                      >
                        {occupancy.percent}%
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-stone-400 tabular-nums">
                      {occupancy.bookedNights} z {occupancy.daysInMonth} nocy ({activeMonthLabel})
                    </div>
                  </div>

                  {/* Akcja */}
                  <div className="flex justify-start sm:justify-end">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditRoom(room);
                      }}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-700 transition hover:border-emerald-700/40 hover:bg-emerald-50 hover:text-emerald-800"
                    >
                      <span>Edytuj</span>
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </Fragment>
        ))}
      </div>
    </div>
  );
}
