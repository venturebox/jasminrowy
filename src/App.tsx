import { Images, Plus, UserPlus } from 'lucide-react';
import { usePathname, useSearchParams } from 'next/navigation';
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { logoutAction } from '@/app/(admin)/admin/login/actions';
import type { PendingBarChange } from './components/ConfirmMoveModal';
import { useContactMessagesStore } from './hooks/useContactMessagesStore';
import type { ReservationModalDraft } from './components/ReservationModal';
import {
  MobileBottomNav,
  RibbonNav,
  type AppTab,
  type RoomsSubView,
} from './components/RibbonNav';
import { ScheduleGrid, type ScrollCommand } from './components/ScheduleGrid';
import { useGalleryStore } from './hooks/useGalleryStore';
import { useLegalPagesStore } from './hooks/useLegalPagesStore';
import { useScheduleStore } from './hooks/useScheduleStore';

const loadConfirmMoveModal = () =>
  import('./components/ConfirmMoveModal').then((m) => ({ default: m.ConfirmMoveModal }));
const loadReservationFinanceView = () =>
  import('./components/ReservationFinanceView').then((m) => ({ default: m.ReservationFinanceView }));
const loadFinanceDashboardView = () =>
  import('./components/FinanceDashboardView').then((m) => ({ default: m.FinanceDashboardView }));
const loadGalleryView = () =>
  import('./components/GalleryView').then((m) => ({ default: m.GalleryView }));
const loadContactMessagesView = () =>
  import('./components/ContactMessagesView').then((m) => ({ default: m.ContactMessagesView }));
const loadLegalPagesView = () =>
  import('./components/LegalPagesView').then((m) => ({ default: m.LegalPagesView }));
const loadGuestDetailView = () =>
  import('./components/GuestDetailView').then((m) => ({ default: m.GuestDetailView }));
const loadGuestsView = () =>
  import('./components/GuestsView').then((m) => ({ default: m.GuestsView }));
const loadReservationModal = () =>
  import('./components/ReservationModal').then((m) => ({ default: m.ReservationModal }));
const loadReservationDetailView = () =>
  import('./components/ReservationDetailView').then((m) => ({ default: m.ReservationDetailView }));
const loadRoomDetailView = () =>
  import('./components/RoomDetailView').then((m) => ({ default: m.RoomDetailView }));
const loadRoomsView = () =>
  import('./components/RoomsView').then((m) => ({ default: m.RoomsView }));

const ConfirmMoveModal = lazy(loadConfirmMoveModal);
const ReservationFinanceView = lazy(loadReservationFinanceView);
const FinanceDashboardView = lazy(loadFinanceDashboardView);
const GalleryView = lazy(loadGalleryView);
const ContactMessagesView = lazy(loadContactMessagesView);
const LegalPagesView = lazy(loadLegalPagesView);
const GuestDetailView = lazy(loadGuestDetailView);
const GuestsView = lazy(loadGuestsView);
const ReservationModal = lazy(loadReservationModal);
const ReservationDetailView = lazy(loadReservationDetailView);
const RoomDetailView = lazy(loadRoomDetailView);
const RoomsView = lazy(loadRoomsView);

const TAB_CHUNK_LOADERS: Partial<Record<AppTab, () => Promise<unknown>>> = {
  guests: loadGuestsView,
  rooms: loadRoomsView,
  finance: loadFinanceDashboardView,
  gallery: loadGalleryView,
  legal: loadLegalPagesView,
  messages: loadContactMessagesView,
};
import type {
  Guest,
  Reservation,
  ReservationInput,
  RoomType,
  RoomTypeInput,
} from './types/schedule';
import { rangesOverlap } from './utils/collision';
import {
  addDays,
  addMonthsToFirstOfMonth,
  diffDays,
  getDateRange,
  getFirstOfMonthIso,
  todayIso,
} from './utils/dateUtils';
import { filterGuests } from './utils/guestSearch';
import { groupRoomTypes } from './utils/roomGrouping';

const INITIAL_BUFFER_BEFORE = 15;
const INITIAL_WINDOW_DAYS = 120;

export function App() {
  const {
    roomTypes,
    units,
    reservations,
    guests,
    dailyRates,
    roomBlocks,
    roomPhotos,
    syncError,
    clearSyncError,
    customAmenities,
    addRoomType,
    updateRoomType,
    deleteRoomType,
    addUnit,
    updateUnit,
    deleteUnit,
    addCustomAmenity,
    deleteCustomAmenity,
    setDailyRateRange,
    clearRoomTypeDailyRates,
    setRoomBlockRange,
    uploadRoomPhotos,
    importRoomPhotos,
    setRoomCoverPhoto,
    reorderRoomPhoto,
    updateRoomPhotoAlt,
    deleteRoomPhoto,
    addGuest,
    updateGuest,
    deleteGuest,
    addReservation,
    updateReservation,
    updateReservationFinance,
    deleteReservation,
  } = useScheduleStore();

  const pathname = usePathname() ?? '/admin';
  const searchParams = useSearchParams();
  const isGalleryPath = pathname.startsWith('/admin/galeria');

  const navigate = useCallback((url: string) => {
    if (typeof window === 'undefined') return;
    const current = `${window.location.pathname}${window.location.search}`;
    if (current === url) return;
    window.history.pushState(null, '', url);
  }, []);

  const gallery = useGalleryStore(isGalleryPath);
  const legalPages = useLegalPagesStore();
  const contactMessages = useContactMessagesStore();
  const [galleryUploadNonce, setGalleryUploadNonce] = useState(0);
  const [guestSearchQuery, setGuestSearchQuery] = useState('');
  const [selectedRoomGroupKey, setSelectedRoomGroupKey] = useState('all');
  const [roomsSubView, setRoomsSubView] = useState<RoomsSubView>('list');

  const routeState = useMemo(() => {
    const normalized = pathname.replace(/\/+$/, '') || '/admin';
    const sub = normalized.replace(/^\/admin\/?/, '');
    const parts = sub ? sub.split('/') : [];
    const section = parts[0] ?? '';

    let activeTab: AppTab = 'schedule';
    let selectedGuestId: string | null = null;
    let isNewGuestRoute = false;
    let roomEditor: { mode: 'create' } | { mode: 'edit'; roomId: string } | null = null;
    let reservationRoute:
      | { kind: 'create' }
      | { kind: 'edit'; id: string }
      | { kind: 'finance'; id: string }
      | null = null;

    if (section === 'klienci') {
      activeTab = 'guests';
      if (parts[1] === 'nowy') {
        isNewGuestRoute = true;
      } else if (parts[1]) {
        selectedGuestId = decodeURIComponent(parts[1]);
      }
    } else if (section === 'pokoje') {
      activeTab = 'rooms';
      if (parts[1] === 'nowy') {
        roomEditor = { mode: 'create' };
      } else if (parts[1]) {
        roomEditor = { mode: 'edit', roomId: decodeURIComponent(parts[1]) };
      }
    } else if (section === 'finanse') {
      activeTab = 'finance';
    } else if (section === 'galeria') {
      activeTab = 'gallery';
    } else if (section === 'strony') {
      activeTab = 'legal';
    } else if (section === 'wiadomosci') {
      activeTab = 'messages';
    } else if (section === 'rezerwacje') {
      activeTab = 'schedule';
      if (parts[1] === 'nowa') {
        reservationRoute = { kind: 'create' };
      } else if (parts[1] && parts[2] === 'finanse') {
        reservationRoute = { kind: 'finance', id: decodeURIComponent(parts[1]) };
      } else if (parts[1]) {
        reservationRoute = { kind: 'edit', id: decodeURIComponent(parts[1]) };
      }
    }

    return {
      activeTab,
      selectedGuestId,
      isNewGuestRoute,
      roomEditor,
      reservationRoute,
    };
  }, [pathname]);

  const {
    activeTab,
    selectedGuestId,
    isNewGuestRoute,
    roomEditor,
    reservationRoute,
  } = routeState;

  const [hasVisitedSchedule, setHasVisitedSchedule] = useState(
    () => activeTab === 'schedule',
  );
  useEffect(() => {
    if (activeTab === 'schedule') {
      setHasVisitedSchedule(true);
    }
  }, [activeTab]);

  const handlePrefetchTab = useCallback((tab: AppTab) => {
    const loader = TAB_CHUNK_LOADERS[tab];
    if (loader) {
      void loader();
    }
  }, []);

  useEffect(() => {
    const preloadAllTabs = () => {
      for (const loader of Object.values(TAB_CHUNK_LOADERS)) {
        if (loader) void loader();
      }
    };
    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      const id = window.requestIdleCallback(preloadAllTabs, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = globalThis.setTimeout(preloadAllTabs, 300);
    return () => globalThis.clearTimeout(timer);
  }, []);

  // Załadowane okno osi czasu (domyślnie ~4 miesiące, rozszerzane automatycznie przy przewijaniu)
  const [windowStart, setWindowStart] = useState<string>(() =>
    addMonthsToFirstOfMonth(todayIso(), -1),
  );
  const [windowDays, setWindowDays] = useState<number>(INITIAL_WINDOW_DAYS);

  // Aktualnie widoczny w oknie przeglądarki fragment (aktualizowany na żywo przy scrollu)
  const [visibleRange, setVisibleRange] = useState<{ start: string; end: string }>(() => {
    const start = addMonthsToFirstOfMonth(todayIso(), 0);
    return { start, end: addDays(addMonthsToFirstOfMonth(todayIso(), 1), -1) };
  });

  const scrollNonceRef = useRef(1);
  const [scrollCommand, setScrollCommand] = useState<ScrollCommand | null>(() => ({
    dateIso: addMonthsToFirstOfMonth(todayIso(), 0),
    behavior: 'auto',
    nonce: 1,
  }));

  const [pendingBarChange, setPendingBarChange] = useState<PendingBarChange | null>(null);

  const modalDraft: ReservationModalDraft | null = useMemo(() => {
    if (isNewGuestRoute) {
      return {
        mode: 'create',
        initialView: 'new_guest',
        initialNewGuestQuery: searchParams.get('q') ?? '',
      };
    }
    if (!reservationRoute) return null;
    if (reservationRoute.kind === 'create') {
      const guestIdParam = searchParams.get('guestId');
      const initialGuest = guestIdParam
        ? guests.find((g) => g.id === guestIdParam)
        : undefined;
      return {
        mode: 'create',
        initialRoomTypeId: searchParams.get('roomTypeId') ?? roomTypes[0]?.id,
        initialUnitId: searchParams.get('unitId'),
        initialCheckIn: searchParams.get('checkIn') ?? todayIso(),
        initialCheckOut: searchParams.get('checkOut') ?? undefined,
        initialGuest,
      };
    }
    return null;
  }, [isNewGuestRoute, reservationRoute, searchParams, guests, roomTypes]);

  const selectedReservation = useMemo(
    () =>
      reservationRoute?.kind === 'edit'
        ? reservations.find((r) => r.id === reservationRoute.id) ?? null
        : null,
    [reservationRoute, reservations],
  );

  const financeReservationId =
    reservationRoute?.kind === 'finance' ? reservationRoute.id : null;

  const dates = useMemo(
    () => getDateRange(windowStart, windowDays),
    [windowStart, windowDays],
  );

  const roomTypeGroups = useMemo(() => groupRoomTypes(roomTypes), [roomTypes]);
  const activeUnits = useMemo(() => units.filter((u) => u.active), [units]);
  const totalCapacity = useMemo(
    () =>
      activeUnits.reduce((sum, u) => {
        const rt = roomTypes.find((t) => t.id === u.roomTypeId);
        return sum + (rt?.capacity ?? 0);
      }, 0),
    [activeUnits, roomTypes],
  );
  const filteredGuests = useMemo(
    () => filterGuests(guests, guestSearchQuery),
    [guests, guestSearchQuery],
  );
  const selectedGuest = useMemo(
    () =>
      selectedGuestId
        ? guests.find((g) => g.id === selectedGuestId) ?? null
        : null,
    [guests, selectedGuestId],
  );
  const financeReservation = useMemo(
    () =>
      financeReservationId
        ? reservations.find((r) => r.id === financeReservationId) ?? null
        : null,
    [reservations, financeReservationId],
  );
  const financeRoomType = useMemo(
    () =>
      financeReservation
        ? roomTypes.find((r) => r.id === financeReservation.roomTypeId)
        : undefined,
    [roomTypes, financeReservation],
  );

  const editingRoomType = useMemo(
    () =>
      roomEditor?.mode === 'edit'
        ? roomTypes.find((r) => r.id === roomEditor.roomId) ?? null
        : null,
    [roomTypes, roomEditor],
  );
  const editingRoomTitle =
    roomEditor === null
      ? null
      : roomEditor.mode === 'create'
        ? 'Nowy typ pokoju'
        : editingRoomType?.name ?? 'Edycja typu';

  const handleChangeTab = (tab: AppTab) => {
    if (tab === 'schedule') navigate('/admin');
    else if (tab === 'guests') navigate('/admin/klienci');
    else if (tab === 'rooms') navigate('/admin/pokoje');
    else if (tab === 'finance') navigate('/admin/finanse');
    else if (tab === 'gallery') navigate('/admin/galeria');
    else if (tab === 'legal') navigate('/admin/strony');
    else if (tab === 'messages') navigate('/admin/wiadomosci');
  };

  const handleDeleteGuest = (id: string) => {
    deleteGuest(id);
    navigate('/admin/klienci');
  };

  // Oblicz obłożenie dla aktualnie widocznego zakresu dat
  const { occupancyPercent, visibleReservationsCount } = useMemo(() => {
    const visibleEndExclusive = addDays(visibleRange.end, 1);
    const visibleDays = Math.max(1, diffDays(visibleRange.start, visibleEndExclusive));
    const visible = reservations.filter((r) =>
      rangesOverlap(r.checkIn, r.checkOut, visibleRange.start, visibleEndExclusive),
    );

    const activeUnitIds = new Set(activeUnits.map((u) => u.id));
    const visibleByUnit = new Map<string, Reservation[]>();
    for (const r of visible) {
      if (!r.unitId) continue;
      const list = visibleByUnit.get(r.unitId) ?? [];
      list.push(r);
      visibleByUnit.set(r.unitId, list);
    }

    const blockedKeys = new Set<string>();
    for (const b of roomBlocks) {
      if (!b.blockType) continue;
      if (!activeUnitIds.has(b.unitId)) continue;
      if (b.date < visibleRange.start || b.date >= visibleEndExclusive) continue;
      const unitRes = visibleByUnit.get(b.unitId) ?? [];
      const overlapsRes = unitRes.some(
        (r) => r.checkIn <= b.date && b.date < r.checkOut,
      );
      if (!overlapsRes) {
        blockedKeys.add(`${b.unitId}::${b.date}`);
      }
    }

    const totalRoomNights = Math.max(0, activeUnits.length * visibleDays - blockedKeys.size);
    if (totalRoomNights === 0) {
      return { occupancyPercent: 0, visibleReservationsCount: visible.length };
    }

    let bookedNights = 0;
    for (const r of visible) {
      const clampedStart = r.checkIn < visibleRange.start ? visibleRange.start : r.checkIn;
      const clampedEnd =
        r.checkOut > visibleEndExclusive ? visibleEndExclusive : r.checkOut;
      bookedNights += Math.max(0, diffDays(clampedStart, clampedEnd));
    }

    return {
      occupancyPercent: Math.min(100, Math.round((bookedNights / totalRoomNights) * 100)),
      visibleReservationsCount: visible.length,
    };
  }, [reservations, roomBlocks, activeUnits, visibleRange]);

  const jumpToDate = useCallback(
    (targetIso: string, behavior: ScrollBehavior = 'smooth') => {
      const windowEnd = addDays(windowStart, windowDays - 1);
      const needsRecenter =
        diffDays(windowStart, targetIso) < 10 || diffDays(targetIso, windowEnd) < 40;

      scrollNonceRef.current += 1;
      if (needsRecenter) {
        setWindowStart(addDays(targetIso, -INITIAL_BUFFER_BEFORE));
        setWindowDays(INITIAL_WINDOW_DAYS);
        setScrollCommand({
          dateIso: targetIso,
          behavior: 'auto',
          nonce: scrollNonceRef.current,
        });
      } else {
        setScrollCommand({
          dateIso: targetIso,
          behavior,
          nonce: scrollNonceRef.current,
        });
      }
      setVisibleRange({ start: targetIso, end: addDays(targetIso, 13) });
    },
    [windowStart, windowDays],
  );

  const handleExtendLeft = useCallback((days: number) => {
    setWindowStart((prev) => addDays(prev, -days));
    setWindowDays((prev) => prev + days);
  }, []);

  const handleExtendRight = useCallback((days: number) => {
    setWindowDays((prev) => prev + days);
  }, []);

  const handleVisibleRangeChange = useCallback((start: string, end: string) => {
    setVisibleRange({ start, end });
  }, []);

  const handleShiftPrev = () => {
    jumpToDate(addMonthsToFirstOfMonth(visibleRange.start, -1), 'smooth');
  };

  const handleShiftNext = () => {
    jumpToDate(addMonthsToFirstOfMonth(visibleRange.start, 1), 'smooth');
  };

  const handleJumpToday = () => {
    jumpToDate(addMonthsToFirstOfMonth(todayIso(), 0), 'smooth');
  };

  const handleSelectMonthYear = (year: number, monthIndex: number) => {
    const firstOfMonth = getFirstOfMonthIso(year, monthIndex);
    jumpToDate(firstOfMonth, 'smooth');
  };

  const closeDrawerToParent = () => {
    const returnTo = searchParams.get('returnTo');
    if (returnTo && returnTo.startsWith('/admin')) {
      navigate(returnTo);
      return;
    }
    if (isNewGuestRoute) {
      navigate('/admin/klienci');
      return;
    }
    navigate('/admin');
  };

  const handleSelectRange = (
    roomTypeId: string,
    unitId: string | null,
    checkIn: string,
    checkOut: string,
  ) => {
    const params = new URLSearchParams({
      roomTypeId,
      checkIn,
      checkOut,
    });
    if (unitId) params.set('unitId', unitId);
    navigate(`/admin/rezerwacje/nowa?${params.toString()}`);
  };

  const handleSelectReservation = (reservation: Reservation) => {
    const returnTo =
      activeTab === 'guests' && selectedGuestId
        ? `?returnTo=${encodeURIComponent(`/admin/klienci/${selectedGuestId}`)}`
        : '';
    navigate(`/admin/rezerwacje/${encodeURIComponent(reservation.id)}${returnTo}`);
  };

  const handleNewReservation = () => {
    const params = new URLSearchParams({ checkIn: todayIso() });
    if (roomTypes[0]?.id) params.set('roomTypeId', roomTypes[0].id);
    navigate(`/admin/rezerwacje/nowa?${params.toString()}`);
  };

  const handleNewGuest = (initialQuery = '') => {
    const params = new URLSearchParams();
    if (initialQuery) params.set('q', initialQuery);
    const qs = params.toString();
    navigate(qs ? `/admin/klienci/nowy?${qs}` : '/admin/klienci/nowy');
  };

  const handleCreateReservationForGuest = (guest: Guest) => {
    const params = new URLSearchParams({
      checkIn: todayIso(),
      guestId: guest.id,
      returnTo: `/admin/klienci/${guest.id}`,
    });
    if (roomTypes[0]?.id) params.set('roomTypeId', roomTypes[0].id);
    navigate(`/admin/rezerwacje/nowa?${params.toString()}`);
  };

  const handleNewRoom = () => {
    navigate('/admin/pokoje/nowy');
  };

  const handleEditRoomType = (roomType: RoomType) => {
    navigate(`/admin/pokoje/${encodeURIComponent(roomType.id)}`);
  };

  const handleSaveRoomType = (input: RoomTypeInput, editId?: string) => {
    if (editId) {
      updateRoomType(editId, input);
    } else {
      const created = addRoomType(input);
      navigate(`/admin/pokoje/${encodeURIComponent(created.id)}`);
    }
  };

  const handleDeleteRoomType = (id: string) => {
    deleteRoomType(id);
    navigate('/admin/pokoje');
  };

  const handleQuickUnitMove = (reservation: Reservation, nextUnitId: string) => {
    updateReservation(reservation.id, {
      roomTypeId: reservation.roomTypeId,
      unitId: nextUnitId,
      unitLocked: true,
      source: reservation.source,
      externalId: reservation.externalId,
      guestId: reservation.guestId,
      guestName: reservation.guestName,
      guestPhone: reservation.guestPhone,
      guestsCount: reservation.guestsCount,
      checkIn: reservation.checkIn,
      checkOut: reservation.checkOut,
      status: reservation.status,
      notes: reservation.notes,
    });
  };

  const handleSave = (input: ReservationInput, editId?: string) => {
    if (editId) {
      updateReservation(editId, input);
    } else {
      addReservation(input);
    }
    closeDrawerToParent();
  };

  const handleDelete = (id: string) => {
    deleteReservation(id);
    closeDrawerToParent();
  };

  const handleConfirmBarChange = () => {
    if (!pendingBarChange) return;
    const {
      reservation,
      nextRoomTypeId,
      nextUnitId,
      nextUnitLocked,
      nextCheckIn,
      nextCheckOut,
    } = pendingBarChange;
    updateReservation(reservation.id, {
      roomTypeId: nextRoomTypeId,
      unitId: nextUnitId,
      unitLocked: nextUnitLocked,
      source: reservation.source,
      externalId: reservation.externalId,
      guestId: reservation.guestId,
      guestName: reservation.guestName,
      guestPhone: reservation.guestPhone,
      guestsCount: reservation.guestsCount,
      checkIn: nextCheckIn,
      checkOut: nextCheckOut,
      status: reservation.status,
      notes: reservation.notes,
    });
    setPendingBarChange(null);
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-white">
      <RibbonNav
        activeTab={activeTab}
        onChangeTab={handleChangeTab}
        onPrefetchTab={handlePrefetchTab}
        visibleStart={visibleRange.start}
        visibleEnd={visibleRange.end}
        occupancyPercent={occupancyPercent}
        visibleReservationsCount={visibleReservationsCount}
        onShiftPrev={handleShiftPrev}
        onShiftNext={handleShiftNext}
        onJumpToday={handleJumpToday}
        onSelectMonthYear={handleSelectMonthYear}
        guestsCount={guests.length}
        filteredGuestsCount={filteredGuests.length}
        guestSearchQuery={guestSearchQuery}
        selectedGuest={selectedGuest}
        onChangeGuestSearch={setGuestSearchQuery}
        onNewGuest={() => handleNewGuest(guestSearchQuery)}
        onBackToGuestsList={() => navigate('/admin/klienci')}
        roomsCount={activeUnits.length}
        totalCapacity={totalCapacity}
        roomGroups={roomTypeGroups}
        selectedRoomGroupKey={selectedRoomGroupKey}
        roomsSubView={roomsSubView}
        editingRoomTitle={editingRoomTitle}
        onChangeRoomGroup={setSelectedRoomGroupKey}
        onChangeRoomsSubView={setRoomsSubView}
        onNewRoom={handleNewRoom}
        onBackToRoomsList={() => navigate('/admin/pokoje')}
        galleryCount={gallery.images.length}
        onAddPhotos={() => setGalleryUploadNonce((n) => n + 1)}
        messagesCount={contactMessages.messages.length}
        unreadMessagesCount={contactMessages.messages.filter((m) => m.status === 'new').length}
        onNewReservation={handleNewReservation}
        onLogout={() => {
          void logoutAction();
        }}
      />

      {syncError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs font-medium text-rose-900"
        >
          <span>{syncError}</span>
          <button
            type="button"
            onClick={clearSyncError}
            className="rounded px-2 py-0.5 text-[11px] font-semibold text-rose-800 hover:bg-rose-100"
          >
            Zamknij
          </button>
        </div>
      )}

      <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        {hasVisitedSchedule && (
          <div
            className={
              activeTab === 'schedule' &&
              reservationRoute?.kind !== 'edit' &&
              reservationRoute?.kind !== 'finance'
                ? 'flex min-h-0 flex-1 flex-col overflow-hidden'
                : 'hidden'
            }
          >
            <ScheduleGrid
              roomTypes={roomTypes}
              units={units}
              reservations={reservations}
              roomBlocks={roomBlocks}
              dailyRates={dailyRates}
              dates={dates}
              activeMonthIso={visibleRange.start}
              scrollCommand={scrollCommand}
              pendingBarChange={pendingBarChange}
              onShiftPrev={handleShiftPrev}
              onShiftNext={handleShiftNext}
              onExtendLeft={handleExtendLeft}
              onExtendRight={handleExtendRight}
              onVisibleRangeChange={handleVisibleRangeChange}
              onSelectRange={handleSelectRange}
              onSelectReservation={handleSelectReservation}
              onQuickUnitMove={handleQuickUnitMove}
              onRequestBarChange={setPendingBarChange}
              onSetRoomBlockRange={setRoomBlockRange}
            />
          </div>
        )}

        <Suspense
          fallback={
            <div className="flex flex-1 items-center justify-center text-xs text-stone-400">
              Ładowanie widoku…
            </div>
          }
        >
        {activeTab === 'schedule' &&
          reservationRoute?.kind === 'edit' &&
          (selectedReservation ? (
              <ReservationDetailView
                reservation={selectedReservation}
                roomTypes={roomTypes}
                units={units}
              guests={guests}
              dailyRates={dailyRates}
              existingReservations={reservations}
              backLabel={
                searchParams.get('returnTo')?.startsWith('/admin/klienci')
                  ? 'Wróć do klienta'
                  : searchParams.get('returnTo')?.startsWith('/admin/finanse')
                    ? 'Wróć do finansów'
                    : 'Wróć do harmonogramu'
              }
              onBack={closeDrawerToParent}
              onAddGuest={addGuest}
              onSave={(input, editId) => updateReservation(editId, input)}
              onDelete={handleDelete}
              onOpenFinance={(res) => {
                const returnTo = `?returnTo=${encodeURIComponent(`/admin/rezerwacje/${res.id}`)}`;
                navigate(`/admin/rezerwacje/${encodeURIComponent(res.id)}/finanse${returnTo}`);
              }}
              onOpenGuest={(gId) => navigate(`/admin/klienci/${encodeURIComponent(gId)}`)}
            />
          ) : (
            <div className="flex flex-1 items-center justify-center bg-stone-50/60 p-6">
              <div className="max-w-sm rounded-xl border border-stone-200 bg-white p-6 text-center shadow-xs">
                <p className="text-sm font-semibold text-stone-900">
                  Ładowanie lub brak rezerwacji
                </p>
                <p className="mt-1 text-xs text-stone-500">
                  Nie znaleziono rezerwacji o podanym identyfikatorze.
                </p>
                <button
                  type="button"
                  onClick={closeDrawerToParent}
                  className="mt-4 h-9 rounded-lg border border-stone-200 bg-white px-4 text-xs font-medium text-stone-700 hover:bg-stone-50"
                >
                  Wróć do harmonogramu
                </button>
              </div>
            </div>
          ))}

        {activeTab === 'schedule' &&
          reservationRoute?.kind === 'finance' &&
          (financeReservation ? (
            <ReservationFinanceView
              reservation={financeReservation}
              roomType={financeRoomType}
              dailyRates={dailyRates}
              allReservations={reservations}
              backLabel={
                searchParams.get('returnTo')?.startsWith('/admin/rezerwacje')
                  ? 'Wróć do rezerwacji'
                  : searchParams.get('returnTo')?.startsWith('/admin/klienci')
                    ? 'Wróć do klienta'
                    : searchParams.get('returnTo')?.startsWith('/admin/finanse')
                      ? 'Wróć do finansów'
                      : 'Wróć do harmonogramu'
              }
              onBack={closeDrawerToParent}
              onOpenReservation={(res) => {
                const returnTo = searchParams.get('returnTo');
                const suffix = returnTo?.startsWith('/admin/klienci')
                  ? `?returnTo=${encodeURIComponent(returnTo)}`
                  : '';
                navigate(`/admin/rezerwacje/${encodeURIComponent(res.id)}${suffix}`);
              }}
              onSaveFinance={updateReservationFinance}
            />
          ) : (
            <div className="flex flex-1 items-center justify-center bg-stone-50/60 p-6">
              <div className="max-w-sm rounded-xl border border-stone-200 bg-white p-6 text-center shadow-xs">
                <p className="text-sm font-semibold text-stone-900">
                  Ładowanie lub brak rezerwacji
                </p>
                <p className="mt-1 text-xs text-stone-500">
                  Nie znaleziono rezerwacji o podanym identyfikatorze.
                </p>
                <button
                  type="button"
                  onClick={closeDrawerToParent}
                  className="mt-4 h-9 rounded-lg border border-stone-200 bg-white px-4 text-xs font-medium text-stone-700 hover:bg-stone-50"
                >
                  Wróć do harmonogramu
                </button>
              </div>
            </div>
          ))}

        {activeTab === 'guests' && selectedGuest && (
          <GuestDetailView
            guest={selectedGuest}
            allGuests={guests}
            roomTypes={roomTypes}
            units={units}
            reservations={reservations}
            dailyRates={dailyRates}
            onUpdateGuest={updateGuest}
            onDeleteGuest={handleDeleteGuest}
            onCreateReservation={handleCreateReservationForGuest}
            onSelectReservation={handleSelectReservation}
            onOpenFinance={(res) => {
              const returnTo = selectedGuestId
                ? `?returnTo=${encodeURIComponent(`/admin/klienci/${selectedGuestId}`)}`
                : '';
              navigate(`/admin/rezerwacje/${encodeURIComponent(res.id)}/finanse${returnTo}`);
            }}
          />
        )}

        {activeTab === 'guests' && !selectedGuest && (
          <GuestsView
            guests={filteredGuests}
            reservations={reservations}
            searchQuery={guestSearchQuery}
            onSelectGuest={(guest) =>
              navigate(`/admin/klienci/${encodeURIComponent(guest.id)}`)
            }
            onAddNewGuest={handleNewGuest}
          />
        )}

        {activeTab === 'rooms' && roomEditor !== null && (
          <RoomDetailView
            mode={roomEditor.mode}
            roomType={editingRoomType ?? undefined}
            units={units}
            reservations={reservations}
            dailyRates={dailyRates}
            roomPhotos={roomPhotos}
            customAmenities={customAmenities}
            onClearAllDailyRates={clearRoomTypeDailyRates}
            onUploadRoomPhotos={uploadRoomPhotos}
            onImportRoomPhotos={importRoomPhotos}
            onSetRoomCoverPhoto={setRoomCoverPhoto}
            onReorderRoomPhoto={reorderRoomPhoto}
            onUpdateRoomPhotoAlt={updateRoomPhotoAlt}
            onDeleteRoomPhoto={deleteRoomPhoto}
            onAddCustomAmenity={addCustomAmenity}
            onDeleteCustomAmenity={deleteCustomAmenity}
            onSaveType={handleSaveRoomType}
            onDeleteType={handleDeleteRoomType}
            onAddUnit={addUnit}
            onUpdateUnit={updateUnit}
            onDeleteUnit={deleteUnit}
            onCancel={() => navigate('/admin/pokoje')}
          />
        )}

        {activeTab === 'rooms' && roomEditor === null && (
          <RoomsView
            roomTypeGroups={roomTypeGroups}
            selectedGroupKey={selectedRoomGroupKey}
            units={units}
            reservations={reservations}
            roomBlocks={roomBlocks}
            dailyRates={dailyRates}
            customAmenities={customAmenities}
            activeMonthIso={visibleRange.start}
            onShiftMonth={(delta) =>
              jumpToDate(addMonthsToFirstOfMonth(visibleRange.start, delta), 'auto')
            }
            onSetRateRange={setDailyRateRange}
            onSetRoomBlockRange={setRoomBlockRange}
            onEditRoomType={handleEditRoomType}
            onOpenGallery={() => navigate('/admin/galeria')}
          />
        )}

        {activeTab === 'finance' && (
          <FinanceDashboardView
            reservations={reservations}
            roomTypes={roomTypes}
            units={units}
            dailyRates={dailyRates}
            roomBlocks={roomBlocks}
            onOpenReservationFinance={(res) => {
              const returnTo = `?returnTo=${encodeURIComponent('/admin/finanse')}`;
              navigate(`/admin/rezerwacje/${encodeURIComponent(res.id)}/finanse${returnTo}`);
            }}
            onOpenReservationDetail={(res) => {
              const returnTo = `?returnTo=${encodeURIComponent('/admin/finanse')}`;
              navigate(`/admin/rezerwacje/${encodeURIComponent(res.id)}${returnTo}`);
            }}
          />
        )}

        {activeTab === 'gallery' && (
          <GalleryView
            images={gallery.images}
            loading={gallery.loading}
            storageError={gallery.storageError}
            uploadNonce={galleryUploadNonce}
            onUploadFiles={gallery.uploadFiles}
            onUpdateImage={gallery.updateImage}
            onDeleteImage={gallery.deleteImage}
            onMoveImage={gallery.moveImage}
            onReorderImage={gallery.reorderImage}
          />
        )}

        {activeTab === 'legal' && (
          <LegalPagesView
            pages={legalPages.pages}
            loading={legalPages.loading}
            storageError={legalPages.error}
            onSavePage={legalPages.saveLegalPage}
          />
        )}

        {activeTab === 'messages' && (
          <ContactMessagesView
            messages={contactMessages.messages}
            loading={contactMessages.loading}
            storageError={contactMessages.error}
            onRefresh={() => void contactMessages.refresh()}
            onUpdateMessage={contactMessages.updateMessage}
            onReplyMessage={contactMessages.replyMessage}
            onDeleteMessage={contactMessages.deleteMessage}
          />
        )}
        </Suspense>

        {/* Główny przycisk dodawania w strefie kciuka na urządzeniach mobilnych (nad dolną nawigacją) */}
        {activeTab !== 'legal' && activeTab !== 'messages' && activeTab !== 'finance' && (
        <button
          type="button"
          onClick={
            activeTab === 'guests'
              ? () => handleNewGuest(guestSearchQuery)
              : activeTab === 'rooms'
                ? handleNewRoom
                : activeTab === 'gallery'
                  ? () => setGalleryUploadNonce((n) => n + 1)
                  : handleNewReservation
          }
          aria-label={
            activeTab === 'guests'
              ? 'Nowy klient'
              : activeTab === 'rooms'
                ? 'Nowy pokój'
                : activeTab === 'gallery'
                  ? 'Dodaj zdjęcia'
                  : 'Nowa rezerwacja'
          }
          className="fixed right-4 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-30 inline-flex h-11 items-center gap-2 rounded-full bg-emerald-700 px-4 text-sm font-medium text-white shadow-lg transition active:scale-[0.98] hover:bg-emerald-800 sm:hidden"
        >
          {activeTab === 'guests' ? (
            <>
              <UserPlus className="h-4 w-4" />
              <span>Klient</span>
            </>
          ) : activeTab === 'rooms' ? (
            <>
              <Plus className="h-4 w-4" />
              <span>Pokój</span>
            </>
          ) : activeTab === 'gallery' ? (
            <>
              <Images className="h-4 w-4" />
              <span>Zdjęcia</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" />
              <span>Rezerwacja</span>
            </>
          )}
        </button>
        )}
      </main>

      <MobileBottomNav
        activeTab={activeTab}
        onChangeTab={handleChangeTab}
        unreadMessagesCount={contactMessages.messages.filter((m) => m.status === 'new').length}
      />

        <Suspense fallback={null}>
          {modalDraft !== null && (
            <ReservationModal
              draft={modalDraft}
              roomTypes={roomTypes}
              units={units}
              guests={guests}
              dailyRates={dailyRates}
              roomBlocks={roomBlocks}
              existingReservations={reservations}
              onAddGuest={addGuest}
              onClose={closeDrawerToParent}
              onSave={handleSave}
              onDelete={handleDelete}
            />
          )}

          {pendingBarChange !== null && (
            <ConfirmMoveModal
              pending={pendingBarChange}
              roomTypes={roomTypes}
              units={units}
              dailyRates={dailyRates}
              onCancel={() => setPendingBarChange(null)}
              onConfirm={handleConfirmBarChange}
            />
          )}
        </Suspense>
      </div>
    );
  }

export default App;
