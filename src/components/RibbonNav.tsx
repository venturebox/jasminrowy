import {
  ArrowLeft,
  BedDouble,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Images,
  LogOut,
  Plus,
  RotateCcw,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  RESERVATION_STATUS_META,
  type Guest,
  type ReservationStatus,
} from '../types/schedule';
import { formatDatePl } from '../utils/dateUtils';
import type { RoomTypeGroup } from '../utils/roomGrouping';
import { MonthYearPicker } from './MonthYearPicker';

export type AppTab = 'schedule' | 'guests' | 'rooms' | 'gallery';
export type ViewDensity = 'standard' | 'month';
export type RoomsSubView = 'list' | 'rates';

interface RibbonNavProps {
  activeTab: AppTab;
  onChangeTab: (tab: AppTab) => void;
  // Harmonogram
  visibleStart: string;
  visibleEnd: string;
  density: ViewDensity;
  occupancyPercent: number;
  visibleReservationsCount: number;
  onShiftPrev: () => void;
  onShiftNext: () => void;
  onJumpToday: () => void;
  onSelectMonthYear: (year: number, monthIndex: number) => void;
  onChangeDensity: (density: ViewDensity) => void;
  // Klienci
  guestsCount: number;
  filteredGuestsCount: number;
  guestSearchQuery: string;
  selectedGuest: Guest | null;
  onChangeGuestSearch: (query: string) => void;
  onNewGuest: () => void;
  onBackToGuestsList: () => void;
  // Pokoje
  roomsCount: number;
  totalCapacity: number;
  roomGroups: RoomTypeGroup[];
  selectedRoomGroupKey: string;
  roomsSubView: RoomsSubView;
  editingRoomTitle: string | null;
  onChangeRoomGroup: (groupKey: string) => void;
  onChangeRoomsSubView: (view: RoomsSubView) => void;
  onNewRoom: () => void;
  onBackToRoomsList: () => void;
  // Galeria
  galleryCount: number;
  onAddPhotos: () => void;
  // Wspólne
  onNewReservation: () => void;
  onResetDemo: () => void;
  onLogout?: () => void;
}

const STATUS_ORDER: ReservationStatus[] = ['checked_in', 'confirmed', 'deposit', 'pending'];

const NAV_TABS: Array<{
  id: AppTab;
  label: string;
  icon: typeof CalendarRange;
}> = [
  { id: 'schedule', label: 'Harmonogram', icon: CalendarRange },
  { id: 'guests', label: 'Klienci', icon: Users },
  { id: 'rooms', label: 'Pokoje', icon: BedDouble },
  { id: 'gallery', label: 'Galeria', icon: Images },
];

function formatShortDate(iso: string): string {
  return formatDatePl(iso).slice(0, 5);
}

export function RibbonNav({
  activeTab,
  onChangeTab,
  visibleStart,
  visibleEnd,
  density,
  occupancyPercent,
  visibleReservationsCount,
  onShiftPrev,
  onShiftNext,
  onJumpToday,
  onSelectMonthYear,
  onChangeDensity,
  guestsCount,
  filteredGuestsCount,
  guestSearchQuery,
  selectedGuest,
  onChangeGuestSearch,
  onNewGuest,
  onBackToGuestsList,
  roomsCount,
  totalCapacity,
  roomGroups,
  selectedRoomGroupKey,
  roomsSubView,
  editingRoomTitle,
  onChangeRoomGroup,
  onChangeRoomsSubView,
  onNewRoom,
  onBackToRoomsList,
  galleryCount,
  onAddPhotos,
  onNewReservation,
  onResetDemo,
  onLogout,
}: RibbonNavProps) {
  return (
    <header className="shrink-0 bg-white">
      {/* Tier 1: Pasek zakładek Ribbon */}
      <div className="flex items-end justify-between gap-3 border-b border-stone-200 bg-stone-50/90 px-4 pt-2 sm:px-6">
        <div className="flex items-end gap-5">
          <div className="flex items-center gap-2.5 pb-2">
            <span
              aria-hidden="true"
              className="grid h-8 w-8 place-items-center rounded-full border border-amber-500 font-brand text-sm font-bold text-emerald-700"
            >
              J
            </span>
            <h1 className="flex flex-col leading-none">
              <span className="font-brand text-[15px] font-bold tracking-[.12em] text-stone-900">
                JAŚMIN
              </span>
              <span className="mt-0.5 text-[9px] font-medium tracking-[.2em] text-amber-600">
                ROWY · ADMIN
              </span>
            </h1>
          </div>

          {/* Zakładki Ribbon na desktopie/tablecie */}
          <nav
            aria-label="Nawigacja główna"
            className="hidden items-end gap-1 sm:flex"
          >
            {NAV_TABS.map(({ id, label, icon: Icon }) => {
              const isActive = activeTab === id;
              const badge =
                id === 'guests'
                  ? guestsCount
                  : id === 'rooms'
                    ? roomsCount
                    : id === 'gallery'
                      ? galleryCount
                      : null;

              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onChangeTab(id)}
                  className={`relative inline-flex items-center gap-1.5 rounded-t-lg border-x border-t px-3.5 py-2 text-xs font-medium transition-colors ${
                    isActive
                      ? '-mb-px border-stone-200 bg-white text-emerald-800'
                      : 'border-transparent bg-transparent text-stone-500 hover:bg-stone-200/50 hover:text-stone-900'
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 top-0 h-0.5 rounded-t-lg bg-amber-500"
                    />
                  )}
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                  {badge !== null && (
                    <span
                      className={`ml-0.5 rounded-full px-1.5 py-0.25 text-[10px] tabular-nums ${
                        isActive
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'bg-stone-200/70 text-stone-600'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Kontekstowe metryki + Reset demo */}
        <div className="flex items-center gap-3 pb-2">
          <div className="hidden text-xs text-stone-500 tabular-nums md:block">
            {activeTab === 'schedule' && (
              <>
                <span>
                  {formatShortDate(visibleStart)} – {formatDatePl(visibleEnd)}
                </span>
                <span className="mx-1.5 text-stone-300">·</span>
                <span>
                  Obłożenie{' '}
                  <strong className="font-semibold text-stone-800">
                    {occupancyPercent}%
                  </strong>
                </span>
                <span className="mx-1.5 text-stone-300">·</span>
                <span>{visibleReservationsCount} rezerwacji</span>
              </>
            )}
            {activeTab === 'guests' && (
              <span>
                Baza klientów:{' '}
                <strong className="font-semibold text-stone-800">
                  {guestsCount}
                </strong>
              </span>
            )}
            {activeTab === 'rooms' && (
              <>
                <span>
                  Pokoje:{' '}
                  <strong className="font-semibold text-stone-800">
                    {roomsCount}
                  </strong>
                </span>
                <span className="mx-1.5 text-stone-300">·</span>
                <span>
                  Łącznie{' '}
                  <strong className="font-semibold text-stone-800">
                    {totalCapacity} miejsc
                  </strong>
                </span>
              </>
            )}
            {activeTab === 'gallery' && (
              <span>
                Zdjęcia:{' '}
                <strong className="font-semibold text-stone-800">{galleryCount}</strong>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onResetDemo}
              title="Przywróć przykładowe dane"
              aria-label="Przywróć przykładowe dane"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 transition hover:bg-stone-200/60 hover:text-stone-700 lg:w-auto lg:gap-1.5 lg:px-2.5 lg:text-xs lg:font-medium"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Przywróć przykładowe</span>
            </button>

            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                title="Wyloguj się"
                aria-label="Wyloguj się"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 transition hover:bg-stone-200/60 hover:text-stone-900 lg:w-auto lg:gap-1.5 lg:px-2.5 lg:text-xs lg:font-medium"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Wyloguj</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Tier 2: Kontekstowy pasek narzędzi Ribbon */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-stone-200 bg-white px-4 py-2 sm:px-6">
        {activeTab === 'schedule' && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <MonthYearPicker
                activeDateIso={visibleStart}
                onSelectMonthYear={onSelectMonthYear}
              />

              <div className="inline-flex items-center rounded-lg border border-stone-200 bg-stone-50 p-0.5">
                <button
                  type="button"
                  onClick={onShiftPrev}
                  aria-label="Przewiń wstecz"
                  className="inline-flex h-8 min-w-8 items-center justify-center rounded-md px-1.5 text-xs font-medium text-stone-700 transition hover:bg-white hover:text-stone-900"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onJumpToday}
                  className="inline-flex h-8 items-center rounded-md px-2.5 text-xs font-medium text-stone-900 transition hover:bg-white"
                >
                  Dziś
                </button>
                <button
                  type="button"
                  onClick={onShiftNext}
                  aria-label="Przewiń naprzód"
                  className="inline-flex h-8 min-w-8 items-center justify-center rounded-md px-1.5 text-xs font-medium text-stone-700 transition hover:bg-white hover:text-stone-900"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <span
                aria-hidden="true"
                className="hidden h-5 w-px bg-stone-200 sm:inline-block"
              />

              <div className="inline-flex items-center rounded-lg border border-stone-200 bg-stone-50 p-0.5 tabular-nums">
                {(
                  [
                    { value: 'standard', label: 'Standard' },
                    { value: 'month', label: 'Miesiąc' },
                  ] as const
                ).map(({ value, label }) => {
                  const active = density === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => onChangeDensity(value)}
                      className={`h-8 rounded-md px-2.5 text-xs font-medium transition ${
                        active
                          ? 'bg-white text-stone-900 shadow-2xs'
                          : 'text-stone-500 hover:text-stone-900'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <span
                aria-hidden="true"
                className="hidden h-5 w-px bg-stone-200 xl:inline-block"
              />

              <div className="flex items-center gap-x-3 gap-y-1 overflow-x-auto py-0.5 text-[11px] text-stone-500 sm:text-xs">
                {STATUS_ORDER.map((status) => {
                  const meta = RESERVATION_STATUS_META[status];
                  return (
                    <div key={status} className="flex shrink-0 items-center gap-1.5">
                      <span className={`h-2.5 w-2.5 rounded-xs ${meta.dotColor}`} />
                      <span>{meta.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={onNewReservation}
              className="hidden h-8 shrink-0 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-xs font-medium text-white transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-1 sm:inline-flex"
            >
              <Plus className="h-3.5 w-3.5" />
              Nowa rezerwacja
            </button>
          </>
        )}

        {activeTab === 'guests' && selectedGuest && (
          <>
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={onBackToGuestsList}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-2.5 text-xs font-medium text-stone-700 transition hover:bg-stone-100 hover:text-stone-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Lista klientów</span>
              </button>
              <span className="text-stone-300" aria-hidden="true">
                /
              </span>
              <span className="truncate text-xs font-semibold text-stone-900 sm:text-sm">
                {selectedGuest.name}
              </span>
            </div>

            <button
              type="button"
              onClick={onNewGuest}
              className="hidden h-8 shrink-0 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-xs font-medium text-white transition hover:bg-emerald-800 sm:inline-flex"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Nowy klient
            </button>
          </>
        )}

        {activeTab === 'guests' && !selectedGuest && (
          <>
            <div className="flex flex-1 items-center gap-3">
              <div className="relative w-full max-w-sm">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-stone-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={guestSearchQuery}
                  onChange={(e) => onChangeGuestSearch(e.target.value)}
                  placeholder="Szukaj po imieniu, telefonie lub e-mailu..."
                  aria-label="Szukaj klienta"
                  className="h-8 w-full rounded-lg border border-stone-200 bg-stone-50 pr-7 pl-8 text-xs text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
                {guestSearchQuery && (
                  <button
                    type="button"
                    aria-label="Wyczyść wyszukiwanie"
                    onClick={() => onChangeGuestSearch('')}
                    className="absolute top-1/2 right-1.5 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded text-stone-400 hover:bg-stone-200/70 hover:text-stone-700"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <span className="hidden text-xs text-stone-500 tabular-nums sm:inline">
                Wyniki: <strong className="font-medium text-stone-800">{filteredGuestsCount}</strong>
              </span>
            </div>

            <button
              type="button"
              onClick={onNewGuest}
              className="hidden h-8 shrink-0 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-xs font-medium text-white transition hover:bg-emerald-800 sm:inline-flex"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Nowy klient
            </button>
          </>
        )}

        {activeTab === 'rooms' && editingRoomTitle !== null && (
          <>
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={onBackToRoomsList}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-2.5 text-xs font-medium text-stone-700 transition hover:bg-stone-100 hover:text-stone-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Lista pokoi</span>
              </button>
              <span className="text-stone-300" aria-hidden="true">
                /
              </span>
              <span className="truncate text-xs font-semibold text-stone-900 sm:text-sm">
                {editingRoomTitle}
              </span>
            </div>

            <button
              type="button"
              onClick={onNewRoom}
              className="hidden h-8 shrink-0 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-xs font-medium text-white transition hover:bg-emerald-800 sm:inline-flex"
            >
              <Plus className="h-3.5 w-3.5" />
              Nowy typ pokoju
            </button>
          </>
        )}

        {activeTab === 'rooms' && editingRoomTitle === null && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              {/* Przełącznik: Lista pokoi | Cennik (dni) */}
              <div className="inline-flex items-center rounded-lg border border-stone-200 bg-stone-50 p-0.5">
                {(
                  [
                    { value: 'list', label: 'Lista pokoi' },
                    { value: 'rates', label: 'Cennik (dni)' },
                  ] as const
                ).map(({ value, label }) => {
                  const active = roomsSubView === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => onChangeRoomsSubView(value)}
                      className={`h-8 rounded-md px-2.5 text-xs font-medium transition ${
                        active
                          ? 'bg-white text-stone-900 shadow-2xs'
                          : 'text-stone-500 hover:text-stone-900'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <span
                aria-hidden="true"
                className="hidden h-5 w-px bg-stone-200 sm:inline-block"
              />

              <div className="flex items-center gap-1 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => onChangeRoomGroup('all')}
                  className={`h-8 shrink-0 rounded-lg px-2.5 text-xs font-medium transition ${
                    selectedRoomGroupKey === 'all'
                      ? 'bg-stone-900 text-white'
                      : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                  }`}
                >
                  Wszystkie ({roomsCount})
                </button>
                {roomGroups.map((group) => {
                  const active = selectedRoomGroupKey === group.key;
                  return (
                    <button
                      key={group.key}
                      type="button"
                      onClick={() => onChangeRoomGroup(group.key)}
                      className={`h-8 shrink-0 rounded-lg px-2.5 text-xs font-medium tabular-nums transition ${
                        active
                          ? 'bg-stone-900 text-white'
                          : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                      }`}
                    >
                      {group.label} ({group.roomTypes.length})
                    </button>
                  );
                })}
              </div>

              <span
                aria-hidden="true"
                className="hidden h-5 w-px bg-stone-200 sm:inline-block"
              />

              <MonthYearPicker
                activeDateIso={visibleStart}
                onSelectMonthYear={onSelectMonthYear}
              />
            </div>

            <button
              type="button"
              onClick={onNewRoom}
              className="hidden h-8 shrink-0 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-xs font-medium text-white transition hover:bg-emerald-800 sm:inline-flex"
            >
              <Plus className="h-3.5 w-3.5" />
              Nowy typ pokoju
            </button>
          </>
        )}
        {activeTab === 'gallery' && (
          <>
            <p className="text-xs text-stone-500">
              Zarządzaj zdjęciami obiektu: albumy, podpisy i wyróżnione ujęcia.
            </p>
            <button
              type="button"
              onClick={onAddPhotos}
              className="hidden h-8 shrink-0 items-center gap-1.5 rounded-lg bg-emerald-700 px-3 text-xs font-medium text-white transition hover:bg-emerald-800 sm:inline-flex"
            >
              <Plus className="h-3.5 w-3.5" />
              Dodaj zdjęcia
            </button>
          </>
        )}
      </div>
    </header>
  );
}

interface MobileBottomNavProps {
  activeTab: AppTab;
  onChangeTab: (tab: AppTab) => void;
}

export function MobileBottomNav({ activeTab, onChangeTab }: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Nawigacja mobilna"
      className="fixed inset-x-0 bottom-0 z-30 flex border-t border-stone-200 bg-white/95 pb-[env(safe-area-inset-bottom)] sm:hidden"
    >
      {NAV_TABS.map(({ id, label, icon: Icon }) => {
        const isActive = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChangeTab(id)}
            className={`relative flex h-14 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
              isActive ? 'text-emerald-700' : 'text-stone-500'
            }`}
          >
            {isActive && (
              <span
                aria-hidden="true"
                className="absolute inset-x-6 top-0 h-0.5 rounded-b-full bg-emerald-700"
              />
            )}
            <Icon className="h-4 w-4" />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
