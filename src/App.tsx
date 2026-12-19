import { Images, Plus, UserPlus } from 'lucide-react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { logoutAction } from '@/app/(admin)/admin/login/actions';
import {
  ConfirmMoveModal,
  type PendingBarChange,
} from './components/ConfirmMoveModal';
import { FinanceDrawer } from './components/FinanceDrawer';
import { GalleryView } from './components/GalleryView';
import { GuestDetailView } from './components/GuestDetailView';
import { GuestsView } from './components/GuestsView';
import {
  ReservationModal,
  type ReservationModalDraft,
} from './components/ReservationModal';
import {
  MobileBottomNav,
  RibbonNav,
  type AppTab,
  type RoomsSubView,
  type ViewDensity,
} from './components/RibbonNav';
import { RoomDetailView } from './components/RoomDetailView';
import { RoomRateGrid } from './components/RoomRateGrid';
import { RoomsView } from './components/RoomsView';
import { ScheduleGrid, type ScrollCommand } from './components/ScheduleGrid';
import { useGalleryStore } from './hooks/useGalleryStore';
import { useScheduleStore } from './hooks/useScheduleStore';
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
    addGuest,
    updateGuest,
    deleteGuest,
    addReservation,
    updateReservation,
    updateReservationFinance,
    deleteReservation,
    resetDemoData,
  } = useScheduleStore();

  const gallery = useGalleryStore();
  const [galleryUploadNonce, setGalleryUploadNonce] = useState(0);
  const [activeTab, setActiveTab] = useState<AppTab>('schedule');
  const [guestSearchQuery, setGuestSearchQuery] = useState('');
  const [selectedGuestId, setSelectedGuestId] = useState<string | null>(null);
  const [selectedRoomGroupKey, setSelectedRoomGroupKey] = useState('all');
  const [roomsSubView, setRoomsSubView] = useState<RoomsSubView>('list');

  // Załadowane okno osi czasu (domyślnie ~4 miesiące, rozszerzane automatycznie przy przewijaniu)
  const [windowStart, setWindowStart] = useState<string>(() =>
    addDays(todayIso(), -INITIAL_BUFFER_BEFORE),
  );
  const [windowDays, setWindowDays] = useState<number>(INITIAL_WINDOW_DAYS);
  const [density, setDensity] = useState<ViewDensity>('standard');

  // Aktualnie widoczny w oknie przeglądarki fragment (aktualizowany na żywo przy scrollu)
  const [visibleRange, setVisibleRange] = useState<{ start: string; end: string }>(() => {
    const start = addDays(todayIso(), -2);
    return { start, end: addDays(start, 13) };
  });

  const scrollNonceRef = useRef(1);
  const [scrollCommand, setScrollCommand] = useState<ScrollCommand | null>(() => ({
    dateIso: addDays(todayIso(), -2),
    behavior: 'auto',
    nonce: 1,
  }));

  const [modalDraft, setModalDraft] = useState<ReservationModalDraft | null>(null);
  const [roomEditor, setRoomEditor] = useState<
    { mode: 'create' } | { mode: 'edit'; roomId: string } | null
  >(null);
  const [financeReservationId, setFinanceReservationId] = useState<string | null>(null);
  const [pendingBarChange, setPendingBarChange] = useState<PendingBarChange | null>(null);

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
    setActiveTab(tab);
    if (tab === 'guests') {
      setSelectedGuestId(null);
    }
    if (tab === 'rooms') {
      setRoomEditor(null);
    }
  };

  const handleDeleteGuest = (id: string) => {
    deleteGuest(id);
    setSelectedGuestId(null);
  };

  // Oblicz obłożenie dla aktualnie widocznego zakresu dat
  const { occupancyPercent, visibleReservationsCount } = useMemo(() => {
    const visibleEndExclusive = addDays(visibleRange.end, 1);
    const visibleDays = Math.max(1, diffDays(visibleRange.start, visibleEndExclusive));
    const visible = reservations.filter((r) =>
      rangesOverlap(r.checkIn, r.checkOut, visibleRange.start, visibleEndExclusive),
    );

    const totalRoomNights = activeUnits.length * visibleDays;
    if (totalRoomNights === 0) {
      return { occupancyPercent: 0, visibleReservationsCount: 0 };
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
  }, [reservations, activeUnits.length, visibleRange]);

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
    const target =
      density === 'month'
        ? addMonthsToFirstOfMonth(visibleRange.start, -1)
        : addDays(visibleRange.start, -14);
    jumpToDate(target, 'smooth');
  };

  const handleShiftNext = () => {
    const target =
      density === 'month'
        ? addMonthsToFirstOfMonth(visibleRange.start, 1)
        : addDays(visibleRange.start, 14);
    jumpToDate(target, 'smooth');
  };

  const handleJumpToday = () => {
    jumpToDate(addDays(todayIso(), -2), 'smooth');
  };

  const handleSelectMonthYear = (year: number, monthIndex: number) => {
    const firstOfMonth = getFirstOfMonthIso(year, monthIndex);
    jumpToDate(firstOfMonth, 'smooth');
  };

  const handleSelectRange = (
    roomTypeId: string,
    unitId: string | null,
    checkIn: string,
    checkOut: string,
  ) => {
    setModalDraft({
      mode: 'create',
      initialRoomTypeId: roomTypeId,
      initialUnitId: unitId,
      initialCheckIn: checkIn,
      initialCheckOut: checkOut,
    });
  };

  const handleSelectReservation = (reservation: Reservation) => {
    setModalDraft({
      mode: 'edit',
      reservation,
    });
  };

  const handleNewReservation = () => {
    setModalDraft({
      mode: 'create',
      initialRoomTypeId: roomTypes[0]?.id,
      initialCheckIn: todayIso(),
    });
  };

  const handleNewGuest = (initialQuery = '') => {
    setModalDraft({
      mode: 'create',
      initialView: 'new_guest',
      initialNewGuestQuery: initialQuery,
    });
  };

  const handleCreateReservationForGuest = (guest: Guest) => {
    setModalDraft({
      mode: 'create',
      initialRoomTypeId: roomTypes[0]?.id,
      initialCheckIn: todayIso(),
      initialGuest: guest,
    });
  };

  const handleNewRoom = () => {
    setActiveTab('rooms');
    setRoomEditor({ mode: 'create' });
  };

  const handleEditRoomType = (roomType: RoomType) => {
    setActiveTab('rooms');
    setRoomEditor({ mode: 'edit', roomId: roomType.id });
  };

  const handleSaveRoomType = (input: RoomTypeInput, editId?: string) => {
    if (editId) {
      updateRoomType(editId, input);
    } else {
      const created = addRoomType(input);
      setRoomEditor({ mode: 'edit', roomId: created.id });
    }
  };

  const handleDeleteRoomType = (id: string) => {
    deleteRoomType(id);
    setRoomEditor(null);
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
    setModalDraft(null);
  };

  const handleDelete = (id: string) => {
    deleteReservation(id);
    setModalDraft(null);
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
        visibleStart={visibleRange.start}
        visibleEnd={visibleRange.end}
        density={density}
        occupancyPercent={occupancyPercent}
        visibleReservationsCount={visibleReservationsCount}
        onShiftPrev={handleShiftPrev}
        onShiftNext={handleShiftNext}
        onJumpToday={handleJumpToday}
        onSelectMonthYear={handleSelectMonthYear}
        onChangeDensity={setDensity}
        guestsCount={guests.length}
        filteredGuestsCount={filteredGuests.length}
        guestSearchQuery={guestSearchQuery}
        selectedGuest={selectedGuest}
        onChangeGuestSearch={setGuestSearchQuery}
        onNewGuest={() => handleNewGuest(guestSearchQuery)}
        onBackToGuestsList={() => setSelectedGuestId(null)}
        roomsCount={activeUnits.length}
        totalCapacity={totalCapacity}
        roomGroups={roomTypeGroups}
        selectedRoomGroupKey={selectedRoomGroupKey}
        roomsSubView={roomsSubView}
        editingRoomTitle={editingRoomTitle}
        onChangeRoomGroup={setSelectedRoomGroupKey}
        onChangeRoomsSubView={setRoomsSubView}
        onNewRoom={handleNewRoom}
        onBackToRoomsList={() => setRoomEditor(null)}
        galleryCount={gallery.images.length}
        onAddPhotos={() => setGalleryUploadNonce((n) => n + 1)}
        onNewReservation={handleNewReservation}
        onResetDemo={resetDemoData}
        onLogout={() => {
          void logoutAction();
        }}
      />

      <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        {activeTab === 'schedule' && (
          <ScheduleGrid
            roomTypes={roomTypes}
            units={units}
            reservations={reservations}
            dailyRates={dailyRates}
            dates={dates}
            activeMonthIso={visibleRange.start}
            density={density}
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
          />
        )}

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
            onOpenFinance={(res) => setFinanceReservationId(res.id)}
          />
        )}

        {activeTab === 'guests' && !selectedGuest && (
          <GuestsView
            guests={filteredGuests}
            reservations={reservations}
            searchQuery={guestSearchQuery}
            onSelectGuest={(guest) => setSelectedGuestId(guest.id)}
            onAddNewGuest={handleNewGuest}
          />
        )}

        {activeTab === 'rooms' && roomEditor !== null && (
          <RoomDetailView
            mode={roomEditor.mode}
            roomType={editingRoomType ?? undefined}
            units={units}
            reservations={reservations}
            customAmenities={customAmenities}
            onAddCustomAmenity={addCustomAmenity}
            onDeleteCustomAmenity={deleteCustomAmenity}
            onSaveType={handleSaveRoomType}
            onDeleteType={handleDeleteRoomType}
            onAddUnit={addUnit}
            onUpdateUnit={updateUnit}
            onDeleteUnit={deleteUnit}
            onCancel={() => setRoomEditor(null)}
          />
        )}

        {activeTab === 'rooms' && roomEditor === null && roomsSubView === 'list' && (
          <RoomsView
            roomTypeGroups={roomTypeGroups}
            selectedGroupKey={selectedRoomGroupKey}
            units={units}
            reservations={reservations}
            customAmenities={customAmenities}
            activeMonthIso={visibleRange.start}
            onEditRoomType={handleEditRoomType}
            onOpenGallery={() => setActiveTab('gallery')}
          />
        )}

        {activeTab === 'rooms' && roomEditor === null && roomsSubView === 'rates' && (
          <RoomRateGrid
            roomTypeGroups={roomTypeGroups}
            selectedGroupKey={selectedRoomGroupKey}
            activeMonthIso={visibleRange.start}
            dailyRates={dailyRates}
            onShiftMonth={(delta) =>
              jumpToDate(addMonthsToFirstOfMonth(visibleRange.start, delta), 'auto')
            }
            onSetRateRange={setDailyRateRange}
            onEditRoomType={handleEditRoomType}
          />
        )}

        {activeTab === 'gallery' && (
          <GalleryView
            images={gallery.images}
            albums={gallery.albums}
            loading={gallery.loading}
            storageError={gallery.storageError}
            uploadNonce={galleryUploadNonce}
            onUploadFiles={gallery.uploadFiles}
            onAddImages={gallery.addImages}
            onUpdateImage={gallery.updateImage}
            onDeleteImage={gallery.deleteImage}
            onMoveImage={gallery.moveImage}
            onReorderImage={gallery.reorderImage}
            onAddAlbum={gallery.addAlbum}
            onRenameAlbum={gallery.renameAlbum}
            onDeleteAlbum={gallery.deleteAlbum}
          />
        )}

        {/* Główny przycisk dodawania w strefie kciuka na urządzeniach mobilnych (nad dolną nawigacją) */}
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
      </main>

      <MobileBottomNav activeTab={activeTab} onChangeTab={handleChangeTab} />

      <ReservationModal
        draft={modalDraft}
        roomTypes={roomTypes}
        units={units}
        guests={guests}
        dailyRates={dailyRates}
        existingReservations={reservations}
        onAddGuest={addGuest}
        onClose={() => setModalDraft(null)}
        onSave={handleSave}
        onDelete={handleDelete}
      />

      <FinanceDrawer
        reservation={financeReservation}
        roomType={financeRoomType}
        dailyRates={dailyRates}
        allReservations={reservations}
        onClose={() => setFinanceReservationId(null)}
        onSaveFinance={updateReservationFinance}
      />

      <ConfirmMoveModal
        pending={pendingBarChange}
        roomTypes={roomTypes}
        units={units}
        dailyRates={dailyRates}
        onCancel={() => setPendingBarChange(null)}
        onConfirm={handleConfirmBarChange}
      />
    </div>
  );
}

export default App;
