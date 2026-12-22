import { useCallback, useEffect, useRef, useState } from 'react';
import { revalidatePublicGallery } from '@/app/(admin)/admin/actions';
import { createClient } from '@/lib/supabase/client';
import { SEED_ROOM_TYPES, SEED_UNITS } from '../data/seedData';
import {
  ROOM_AMENITY_LABELS,
  type BuiltInRoomAmenity,
  type CustomAmenity,
  type DailyRatesMap,
  type Guest,
  type GuestInput,
  type InvoiceRecord,
  type Reservation,
  type ReservationFinance,
  type ReservationInput,
  type ReservationSource,
  type RoomBlock,
  type RoomBlockType,
  type RoomPhoto,
  type RoomType,
  type RoomTypeInput,
  type Unit,
  type UnitInput,
} from '../types/schedule';
import { addDays, diffDays, todayIso } from '../utils/dateUtils';
import { syncReservationStatusWithPayment } from '../utils/finance';
import {
  deriveGuestsFromReservations,
  normalizeSearchText,
  normalizeStoredGuest,
} from '../utils/guestSearch';
import { compressImageFileToBlob } from '../utils/imageUpload';
import { reflowReservations } from '../utils/unitAssignment';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (id: string) => UUID_REGEX.test(id);

function slugifyRoomType(name: string, id: string): string {
  const ascii = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'L')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const suffix = id.replace(/[^a-z0-9]/gi, '').slice(-6).toLowerCase() || 'room';
  return ascii ? `${ascii}-${suffix}` : `pokoj-${suffix}`;
}

interface SupabaseRoomTypeRow {
  id: string;
  name: string;
  category: RoomType['category'];
  capacity: number;
  price_per_night: number | string;
  area_sqm: number;
  short_description: string | null;
  description: string | null;
  beds: RoomType['beds'] | null;
  amenities: RoomType['amenities'] | null;
  beds24_room_id: number | null;
}

interface SupabaseUnitRow {
  id: string;
  room_type_id: string;
  label: string;
  floor: string | null;
  active: boolean;
  beds24_unit_id: number | null;
}

interface SupabaseDailyRateRow {
  room_type_id: string;
  date: string;
  price: number | string;
}

interface SupabaseRoomBlockRow {
  id: string;
  unit_id: string;
  room_type_id: string;
  date: string;
  block_type: RoomBlockType | null;
  allowed_source?: ReservationSource | null;
  reason: string | null;
}

function mapSupabaseRoomBlock(row: SupabaseRoomBlockRow): RoomBlock {
  return {
    id: row.id,
    unitId: row.unit_id,
    roomTypeId: row.room_type_id,
    date: String(row.date).slice(0, 10),
    blockType: row.block_type ?? null,
    allowedSource: row.allowed_source ?? null,
    reason: row.reason ?? undefined,
  };
}

interface SupabaseRoomPhotoRow {
  id: string;
  room_type_id: string;
  url: string;
  storage_path: string | null;
  alt: string;
  is_cover: boolean;
  sort_order: number;
  created_at: string;
}

function mapSupabaseRoomPhoto(row: SupabaseRoomPhotoRow): RoomPhoto {
  return {
    id: row.id,
    roomTypeId: row.room_type_id,
    url: row.url,
    storagePath: row.storage_path,
    alt: row.alt,
    isCover: row.is_cover,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
  };
}

function mapSupabaseRoomType(row: SupabaseRoomTypeRow): RoomType {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    capacity: row.capacity,
    pricePerNight: Number(row.price_per_night),
    areaSqm: row.area_sqm,
    shortDescription: row.short_description ?? '',
    description: row.description ?? '',
    beds: Array.isArray(row.beds) ? row.beds : [],
    amenities: Array.isArray(row.amenities) ? row.amenities : [],
    beds24RoomId: row.beds24_room_id ?? undefined,
  };
}

function mapSupabaseUnit(row: SupabaseUnitRow): Unit {
  return {
    id: row.id,
    roomTypeId: row.room_type_id,
    label: row.label,
    floor: row.floor ?? 'Parter',
    active: row.active,
    beds24UnitId: row.beds24_unit_id ?? undefined,
  };
}

interface SupabaseReservationRow {
  id: string;
  room_type_id: string;
  unit_id: string | null;
  unit_locked: boolean;
  source: Reservation['source'];
  guest_name: string;
  guest_email: string | null;
  guest_phone: string | null;
  guests_count: number;
  check_in: string;
  check_out: string;
  status: Reservation['status'];
  notes: string | null;
  payment_status: ReservationFinance['paymentStatus'] | null;
  paid_amount: number | string | null;
  payment_method: ReservationFinance['paymentMethod'] | null;
  paid_at: string | null;
  invoice: InvoiceRecord | null;
  created_at: string;
}

function mapSupabaseReservation(row: SupabaseReservationRow): Reservation {
  const paidAmount = Number(row.paid_amount ?? 0);
  const paymentStatus = row.payment_status ?? 'unpaid';

  return {
    id: row.id,
    roomTypeId: row.room_type_id,
    unitId: row.unit_id,
    unitLocked: row.unit_locked,
    source: row.source,
    guestName: row.guest_name,
    guestPhone: row.guest_phone ?? '',
    guestsCount: row.guests_count,
    checkIn: row.check_in,
    checkOut: row.check_out,
    status: row.status,
    notes: row.notes ?? '',
    finance: {
      paymentStatus,
      paidAmount,
      paymentMethod: row.payment_method ?? null,
      paidAt: row.paid_at ? String(row.paid_at).slice(0, 10) : '',
      invoice: row.invoice ?? null,
    },
    createdAt: row.created_at,
  };
}

const ROOM_TYPES_STORAGE_KEY = 'jasminowy_schedule_room_types_v2';
const UNITS_STORAGE_KEY = 'jasminowy_schedule_units_v2';
const RESERVATIONS_STORAGE_KEY = 'jasminowy_schedule_reservations_v2';
const DAILY_RATES_STORAGE_KEY = 'jasminowy_schedule_daily_rates_v2';
const GUESTS_STORAGE_KEY = 'jasminowy_schedule_guests_v1';
const CUSTOM_AMENITIES_STORAGE_KEY = 'jasminowy_schedule_custom_amenities_v1';
const SEED_VERSION_STORAGE_KEY = 'jasminowy_schedule_seed_version_v1';
const CURRENT_SEED_VERSION = '2026-12-supabase-only-v1';

interface InitialV2State {
  roomTypes: RoomType[];
  units: Unit[];
  reservations: Reservation[];
  dailyRates: DailyRatesMap;
}

function loadInitialV2State(): InitialV2State {
  try {
    const seedVersion = window.localStorage.getItem(SEED_VERSION_STORAGE_KEY);
    const rawTypes = window.localStorage.getItem(ROOM_TYPES_STORAGE_KEY);
    const rawUnits = window.localStorage.getItem(UNITS_STORAGE_KEY);
    const rawRes = window.localStorage.getItem(RESERVATIONS_STORAGE_KEY);
    const rawRates = window.localStorage.getItem(DAILY_RATES_STORAGE_KEY);

    if (seedVersion === CURRENT_SEED_VERSION && rawTypes && rawUnits) {
      const roomTypes = JSON.parse(rawTypes) as RoomType[];
      const units = JSON.parse(rawUnits) as Unit[];
      const reservations = rawRes
        ? (JSON.parse(rawRes) as Reservation[]).filter((item) => isUuid(item.id))
        : [];
      const dailyRates = rawRates ? (JSON.parse(rawRates) as DailyRatesMap) : {};
      if (Array.isArray(roomTypes) && roomTypes.length > 0 && Array.isArray(units)) {
        return { roomTypes, units, reservations, dailyRates };
      }
    }

    if (seedVersion !== CURRENT_SEED_VERSION) {
      window.localStorage.removeItem(RESERVATIONS_STORAGE_KEY);
      window.localStorage.removeItem(GUESTS_STORAGE_KEY);
      window.localStorage.setItem(SEED_VERSION_STORAGE_KEY, CURRENT_SEED_VERSION);
    }
  } catch {
    // Ignoruj błędy localStorage
  }

  return {
    roomTypes: SEED_ROOM_TYPES,
    units: SEED_UNITS,
    reservations: [],
    dailyRates: {},
  };
}

function loadCustomAmenitiesFromStorage(): CustomAmenity[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_AMENITIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item): item is CustomAmenity =>
          item && typeof item.id === 'string' && typeof item.label === 'string',
      );
    }
  } catch {
    // Ignoruj błędy
  }
  return [];
}

function loadGuestsFromStorage(initialReservations: Reservation[]): Guest[] {
  try {
    const raw = window.localStorage.getItem(GUESTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((item) => normalizeStoredGuest(item));
      }
    }
    const derived = deriveGuestsFromReservations(initialReservations);
    window.localStorage.setItem(GUESTS_STORAGE_KEY, JSON.stringify(derived));
    return derived;
  } catch {
    return deriveGuestsFromReservations(initialReservations);
  }
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export interface ScheduleStore {
  roomTypes: RoomType[];
  units: Unit[];
  reservations: Reservation[];
  guests: Guest[];
  dailyRates: DailyRatesMap;
  roomBlocks: RoomBlock[];
  roomPhotos: RoomPhoto[];
  syncError: string | null;
  clearSyncError: () => void;
  customAmenities: CustomAmenity[];
  addRoomType: (input: RoomTypeInput) => RoomType;
  updateRoomType: (id: string, input: RoomTypeInput) => void;
  deleteRoomType: (id: string) => void;
  addUnit: (input: UnitInput) => Unit;
  updateUnit: (id: string, patch: Partial<Omit<Unit, 'id' | 'roomTypeId'>>) => void;
  deleteUnit: (id: string) => void;
  addCustomAmenity: (label: string) => { id: string; label: string };
  deleteCustomAmenity: (id: string) => void;
  setDailyRateRange: (
    roomTypeId: string,
    startIso: string,
    endIsoInclusive: string,
    price: number | null,
  ) => void;
  clearRoomTypeDailyRates: (roomTypeId: string) => void;
  setRoomBlockRange: (
    unitId: string,
    roomTypeId: string,
    startIso: string,
    endIsoInclusive: string,
    blockType: RoomBlockType | null,
    reason?: string,
    allowedSource?: ReservationSource | null,
  ) => void;
  uploadRoomPhotos: (roomTypeId: string, files: File[]) => Promise<void>;
  importRoomPhotos: (
    roomTypeId: string,
    items: Array<{ url: string; alt: string }>,
  ) => Promise<void>;
  setRoomCoverPhoto: (roomTypeId: string, photoId: string) => Promise<void>;
  reorderRoomPhoto: (
    roomTypeId: string,
    photoId: string,
    targetIndex: number,
  ) => Promise<void>;
  updateRoomPhotoAlt: (photoId: string, alt: string) => Promise<void>;
  deleteRoomPhoto: (photoId: string) => Promise<void>;
  addGuest: (input: GuestInput) => Guest;
  updateGuest: (id: string, input: GuestInput) => void;
  deleteGuest: (id: string) => void;
  addReservation: (input: ReservationInput) => Reservation;
  updateReservation: (id: string, input: ReservationInput) => void;
  updateReservationFinance: (
    id: string,
    finance: ReservationFinance,
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteReservation: (id: string) => void;
  reflowAll: () => void;
}

export function useScheduleStore(): ScheduleStore {
  const [initial] = useState<InitialV2State>(loadInitialV2State);
  const [roomTypes, setRoomTypes] = useState<RoomType[]>(initial.roomTypes);
  const [units, setUnits] = useState<Unit[]>(initial.units);
  const [reservations, setReservations] = useState<Reservation[]>(initial.reservations);
  const [guests, setGuests] = useState<Guest[]>(() =>
    loadGuestsFromStorage(initial.reservations),
  );
  const [dailyRates, setDailyRates] = useState<DailyRatesMap>(initial.dailyRates);
  const [roomBlocks, setRoomBlocks] = useState<RoomBlock[]>([]);
  const [syncError, setSyncError] = useState<string | null>(null);
  const clearSyncError = useCallback(() => setSyncError(null), []);

  const handleDbResult = useCallback(
    (errorPrefix: string, shouldRevalidate = false) =>
      ({ error }: { error: { message: string } | null }) => {
        if (error) {
          setSyncError(`${errorPrefix}: ${error.message}`);
          return;
        }
        setSyncError(null);
        if (shouldRevalidate) {
          void revalidatePublicGallery().catch(() => {});
        }
      },
    [],
  );
  const [roomPhotos, setRoomPhotos] = useState<RoomPhoto[]>([]);
  const [customAmenities, setCustomAmenities] = useState<CustomAmenity[]>(
    loadCustomAmenitiesFromStorage,
  );
  const unitsRef = useRef<Unit[]>(units);
  const roomBlocksRef = useRef<RoomBlock[]>(roomBlocks);
  const reservationsRef = useRef<Reservation[]>(reservations);
  useEffect(() => {
    unitsRef.current = units;
  }, [units]);
  useEffect(() => {
    roomBlocksRef.current = roomBlocks;
  }, [roomBlocks]);
  useEffect(() => {
    reservationsRef.current = reservations;
  }, [reservations]);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        window.localStorage.setItem(CUSTOM_AMENITIES_STORAGE_KEY, JSON.stringify(customAmenities));
        window.localStorage.setItem(ROOM_TYPES_STORAGE_KEY, JSON.stringify(roomTypes));
        window.localStorage.setItem(UNITS_STORAGE_KEY, JSON.stringify(units));
        window.localStorage.setItem(DAILY_RATES_STORAGE_KEY, JSON.stringify(dailyRates));
        window.localStorage.setItem(RESERVATIONS_STORAGE_KEY, JSON.stringify(reservations));
        window.localStorage.setItem(GUESTS_STORAGE_KEY, JSON.stringify(guests));
      } catch {
        // Ignoruj
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [customAmenities, roomTypes, units, dailyRates, reservations, guests]);

  useEffect(() => {
    let active = true;
    const minDate = addDays(todayIso(), -60);
    const loadRemoteCatalog = async () => {
      try {
        const supabase = createClient();
        const [typesRes, unitsRes, ratesRes, blocksRes, photosRes] = await Promise.all([
          supabase
            .from('room_types')
            .select('*')
            .order('sort_order', { ascending: true })
            .order('created_at', { ascending: true }),
          supabase
            .from('units')
            .select('*')
            .order('sort_order', { ascending: true })
            .order('created_at', { ascending: true }),
          supabase.from('daily_rates').select('*').gte('date', minDate),
          supabase.from('room_blocks').select('*').gte('date', minDate),
          supabase
            .from('room_photos')
            .select('*')
            .order('sort_order', { ascending: true })
            .order('created_at', { ascending: true }),
        ]);

        if (!active) return;

        if (!typesRes.error && typesRes.data && typesRes.data.length > 0) {
          setRoomTypes((typesRes.data as SupabaseRoomTypeRow[]).map(mapSupabaseRoomType));
        }

        const remoteBlocks =
          !blocksRes.error && blocksRes.data
            ? (blocksRes.data as SupabaseRoomBlockRow[]).map(mapSupabaseRoomBlock)
            : null;
        if (remoteBlocks) {
          setRoomBlocks(remoteBlocks);
        }

        if (!unitsRes.error && unitsRes.data) {
          const remoteUnits = (unitsRes.data as SupabaseUnitRow[]).map(mapSupabaseUnit);
          if (remoteUnits.length > 0) {
            setUnits(remoteUnits);
            setReservations(
              (resPrev) =>
                reflowReservations(resPrev, remoteUnits, undefined, remoteBlocks ?? []).reservations,
            );
          }
        }

        if (!ratesRes.error && ratesRes.data) {
          const nextRates: DailyRatesMap = {};
          for (const row of ratesRes.data as SupabaseDailyRateRow[]) {
            if (!nextRates[row.room_type_id]) {
              nextRates[row.room_type_id] = {};
            }
            nextRates[row.room_type_id][String(row.date).slice(0, 10)] = Number(row.price);
          }
          setDailyRates(nextRates);
        }

        if (!photosRes.error && photosRes.data) {
          setRoomPhotos((photosRes.data as SupabaseRoomPhotoRow[]).map(mapSupabaseRoomPhoto));
        }
      } catch {
        // Ignoruj w trybie offline / testowym
      }
    };

    void loadRemoteCatalog();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    let lastSyncAt = 0;
    const minDate = addDays(todayIso(), -60);

    const loadRemoteReservations = async () => {
      lastSyncAt = Date.now();
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from('reservations')
          .select('*')
          .gte('check_out', minDate)
          .order('created_at', { ascending: false });

        if (!active || error || !data) return;

        const remoteRows = (data as SupabaseReservationRow[]).map(mapSupabaseReservation);

        setReservations(
          reflowReservations(remoteRows, unitsRef.current, undefined, roomBlocksRef.current)
            .reservations,
        );

        setGuests((prev) => {
          const existingNames = new Set(prev.map((g) => normalizeSearchText(g.name)));
          const added: Guest[] = [];
          for (const row of data as SupabaseReservationRow[]) {
            const trimmedName = row.guest_name.trim();
            if (!trimmedName) continue;
            const normName = normalizeSearchText(trimmedName);
            if (existingNames.has(normName)) continue;
            existingNames.add(normName);
            const parts = trimmedName.split(/\s+/);
            const firstName = parts[0] ?? trimmedName;
            const lastName = parts.slice(1).join(' ');
            added.push({
              id: generateId('guest'),
              firstName,
              lastName,
              name: trimmedName,
              phone: row.guest_phone ?? '',
              email: row.guest_email ?? '',
              notes: row.source === 'website' ? 'Gość ze strony WWW' : '',
              createdAt: row.created_at,
            });
          }
          return added.length > 0 ? [...prev, ...added] : prev;
        });
      } catch {
        // Ignoruj w trybie offline / testowym
      }
    };

    void loadRemoteReservations();

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastSyncAt > 30_000) {
        void loadRemoteReservations();
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      active = false;
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, []);

  const addRoomType = useCallback((input: RoomTypeInput): RoomType => {
    const created: RoomType = {
      id: generateId('type'),
      name: input.name.trim(),
      category: input.category,
      capacity: Math.max(1, input.capacity),
      pricePerNight: Math.max(1, input.pricePerNight),
      areaSqm: Math.max(1, input.areaSqm),
      shortDescription: input.shortDescription.trim(),
      description: input.description.trim(),
      beds: input.beds.filter((b) => b.count > 0),
      amenities: input.amenities,
      beds24RoomId: input.beds24RoomId,
    };
    setRoomTypes((prev) => [...prev, created]);

    const supabase = createClient();
    void supabase
      .from('room_types')
      .insert({
        id: created.id,
        slug: slugifyRoomType(created.name, created.id),
        name: created.name,
        category: created.category,
        capacity: created.capacity,
        price_per_night: created.pricePerNight,
        area_sqm: created.areaSqm,
        short_description: created.shortDescription,
        description: created.description,
        beds: created.beds,
        amenities: created.amenities,
        beds24_room_id: created.beds24RoomId ?? null,
      })
      .then(handleDbResult('Nie udało się dodać typu pokoju w bazie', true));

    return created;
  }, [handleDbResult]);

  const updateRoomType = useCallback((id: string, input: RoomTypeInput) => {
    const normalizedName = input.name.trim();
    const normalizedCapacity = Math.max(1, input.capacity);
    const normalizedPrice = Math.max(1, input.pricePerNight);
    const normalizedArea = Math.max(1, input.areaSqm);
    const normalizedShort = input.shortDescription.trim();
    const normalizedDesc = input.description.trim();
    const normalizedBeds = input.beds.filter((b) => b.count > 0);

    setRoomTypes((prev) =>
      prev.map((rt) =>
        rt.id === id
          ? {
              ...rt,
              name: normalizedName,
              category: input.category,
              capacity: normalizedCapacity,
              pricePerNight: normalizedPrice,
              areaSqm: normalizedArea,
              shortDescription: normalizedShort,
              description: normalizedDesc,
              beds: normalizedBeds,
              amenities: input.amenities,
              beds24RoomId: input.beds24RoomId,
            }
          : rt,
      ),
    );

    const supabase = createClient();
    void supabase
      .from('room_types')
      .update({
        name: normalizedName,
        category: input.category,
        capacity: normalizedCapacity,
        price_per_night: normalizedPrice,
        area_sqm: normalizedArea,
        short_description: normalizedShort,
        description: normalizedDesc,
        beds: normalizedBeds,
        amenities: input.amenities,
        beds24_room_id: input.beds24RoomId ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .then(({ error }) => {
        if (error) {
          setSyncError(`Nie udało się zapisać zmian pokoju w bazie: ${error.message}`);
          return;
        }
        setSyncError(null);
        void revalidatePublicGallery().catch(() => {});
      });
  }, []);

  const deleteRoomType = useCallback((id: string) => {
    setRoomTypes((prev) => prev.filter((rt) => rt.id !== id));
    setUnits((prev) => prev.filter((u) => u.roomTypeId !== id));
    setDailyRates((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });

    const supabase = createClient();
    void supabase
      .from('room_types')
      .delete()
      .eq('id', id)
      .then(handleDbResult('Nie udało się usunąć typu pokoju z bazy', true));
  }, [handleDbResult]);

  const addUnit = useCallback((input: UnitInput): Unit => {
    const created: Unit = {
      id: generateId('unit'),
      roomTypeId: input.roomTypeId,
      label: input.label.trim() || 'Pokój',
      floor: input.floor.trim() || 'Parter',
      active: input.active,
      beds24UnitId: input.beds24UnitId,
    };
    setUnits((prev) => {
      const nextUnits = [...prev, created];
      setReservations((resPrev) =>
        reflowReservations(resPrev, nextUnits, [created.roomTypeId]).reservations,
      );
      return nextUnits;
    });

    const supabase = createClient();
    void supabase
      .from('units')
      .insert({
        id: created.id,
        room_type_id: created.roomTypeId,
        label: created.label,
        floor: created.floor,
        active: created.active,
        beds24_unit_id: created.beds24UnitId ?? null,
      })
      .then(handleDbResult('Nie udało się dodać pokoju w bazie', true));

    return created;
  }, [handleDbResult]);

  const updateUnit = useCallback(
    (id: string, patch: Partial<Omit<Unit, 'id' | 'roomTypeId'>>) => {
      setUnits((prev) => {
        const nextUnits = prev.map((u) => (u.id === id ? { ...u, ...patch } : u));
        const target = nextUnits.find((u) => u.id === id);
        if (target && patch.active !== undefined) {
          setReservations((resPrev) =>
            reflowReservations(resPrev, nextUnits, [target.roomTypeId]).reservations,
          );
        }
        return nextUnits;
      });

      const dbPatch: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (patch.label !== undefined) dbPatch.label = patch.label.trim() || 'Pokój';
      if (patch.floor !== undefined) dbPatch.floor = patch.floor.trim() || 'Parter';
      if (patch.active !== undefined) dbPatch.active = patch.active;
      if ('beds24UnitId' in patch) dbPatch.beds24_unit_id = patch.beds24UnitId ?? null;

      const supabase = createClient();
      void supabase
        .from('units')
        .update(dbPatch)
        .eq('id', id)
        .then(handleDbResult('Nie udało się zaktualizować pokoju w bazie', true));
    },
    [handleDbResult],
  );

  const deleteUnit = useCallback((id: string) => {
    setUnits((prev) => {
      const target = prev.find((u) => u.id === id);
      const nextUnits = prev.filter((u) => u.id !== id);
      if (target) {
        setReservations((resPrev) =>
          reflowReservations(resPrev, nextUnits, [target.roomTypeId]).reservations,
        );
      }
      return nextUnits;
    });

    const supabase = createClient();
    void supabase
      .from('units')
      .delete()
      .eq('id', id)
      .then(handleDbResult('Nie udało się usunąć pokoju z bazy', true));
  }, [handleDbResult]);

  const addCustomAmenity = useCallback(
    (label: string): { id: string; label: string } => {
      const trimmed = label.trim();
      const normalized = normalizeSearchText(trimmed);

      for (const key of Object.keys(ROOM_AMENITY_LABELS) as BuiltInRoomAmenity[]) {
        if (normalizeSearchText(ROOM_AMENITY_LABELS[key]) === normalized) {
          return { id: key, label: ROOM_AMENITY_LABELS[key] };
        }
      }

      const existingCustom = customAmenities.find(
        (item) => normalizeSearchText(item.label) === normalized,
      );
      if (existingCustom) return existingCustom;

      const created: CustomAmenity = {
        id: generateId('amenity'),
        label: trimmed,
      };
      setCustomAmenities((prev) => [...prev, created]);
      return created;
    },
    [customAmenities],
  );

  const deleteCustomAmenity = useCallback((id: string) => {
    setCustomAmenities((prev) => prev.filter((item) => item.id !== id));
    setRoomTypes((prev) =>
      prev.map((rt) =>
        rt.amenities.includes(id)
          ? { ...rt, amenities: rt.amenities.filter((a) => a !== id) }
          : rt,
      ),
    );
  }, []);

  const setDailyRateRange = useCallback(
    (
      roomTypeId: string,
      startIso: string,
      endIsoInclusive: string,
      price: number | null,
    ) => {
      const from = startIso <= endIsoInclusive ? startIso : endIsoInclusive;
      const to = startIso <= endIsoInclusive ? endIsoInclusive : startIso;
      const count = diffDays(from, to) + 1;
      if (count <= 0) return;

      setDailyRates((prev) => {
        const typeMap = { ...(prev[roomTypeId] ?? {}) };
        for (let i = 0; i < count; i += 1) {
          const dayIso = addDays(from, i);
          if (price === null) {
            delete typeMap[dayIso];
          } else {
            typeMap[dayIso] = Math.max(1, Math.round(price));
          }
        }
        return { ...prev, [roomTypeId]: typeMap };
      });

      const supabase = createClient();
      if (price === null) {
        void supabase
          .from('daily_rates')
          .delete()
          .eq('room_type_id', roomTypeId)
          .gte('date', from)
          .lte('date', to)
          .then(({ error }) => {
            if (error) {
              setSyncError(`Nie udało się usunąć stawek w bazie: ${error.message}`);
              return;
            }
            setSyncError(null);
            void revalidatePublicGallery().catch(() => {});
          });
      } else {
        const rounded = Math.max(1, Math.round(price));
        const rows = Array.from({ length: count }, (_, i) => ({
          room_type_id: roomTypeId,
          date: addDays(from, i),
          price: rounded,
        }));
        void supabase
          .from('daily_rates')
          .upsert(rows, { onConflict: 'room_type_id,date' })
          .then(({ error }) => {
            if (error) {
              setSyncError(`Nie udało się zapisać stawek w bazie: ${error.message}`);
              return;
            }
            setSyncError(null);
            void revalidatePublicGallery().catch(() => {});
          });
      }
    },
    [],
  );

  const clearRoomTypeDailyRates = useCallback((roomTypeId: string) => {
    setDailyRates((prev) => {
      if (!prev[roomTypeId]) return prev;
      const next = { ...prev };
      delete next[roomTypeId];
      return next;
    });
    const supabase = createClient();
    void supabase.from('daily_rates').delete().eq('room_type_id', roomTypeId);
  }, []);

  const setRoomBlockRange = useCallback(
    (
      unitId: string,
      roomTypeId: string,
      startIso: string,
      endIsoInclusive: string,
      blockType: RoomBlockType | null,
      reason?: string,
      allowedSource?: ReservationSource | null,
    ) => {
      const from = startIso <= endIsoInclusive ? startIso : endIsoInclusive;
      const to = startIso <= endIsoInclusive ? endIsoInclusive : startIso;
      const count = diffDays(from, to) + 1;
      if (count <= 0) return;

      const trimmedReason = (reason ?? '').trim() || undefined;
      const normalizedSource = allowedSource ?? null;
      const days = Array.from({ length: count }, (_, i) => addDays(from, i));
      const daySet = new Set(days);

      setRoomBlocks((prev) => {
        const filtered = prev.filter(
          (b) => !(b.unitId === unitId && daySet.has(b.date)),
        );
        if (blockType === null && normalizedSource === null) return filtered;
        const added: RoomBlock[] = days.map((date) => ({
          id: generateId('block'),
          unitId,
          roomTypeId,
          date,
          blockType,
          allowedSource: normalizedSource,
          reason: trimmedReason,
        }));
        return [...filtered, ...added];
      });

      const supabase = createClient();
      if (blockType === null && normalizedSource === null) {
        void supabase
          .from('room_blocks')
          .delete()
          .eq('unit_id', unitId)
          .gte('date', from)
          .lte('date', to)
          .then(({ error }) => {
            if (error) {
              setSyncError(`Nie udało się usunąć blokady w bazie: ${error.message}`);
              return;
            }
            setSyncError(null);
            void revalidatePublicGallery().catch(() => {});
          });
      } else {
        const rows = days.map((date) => ({
          unit_id: unitId,
          room_type_id: roomTypeId,
          date,
          block_type: blockType,
          allowed_source: normalizedSource,
          reason: trimmedReason ?? null,
        }));
        void supabase
          .from('room_blocks')
          .upsert(rows, { onConflict: 'unit_id,date' })
          .then(({ error }) => {
            if (error) {
              setSyncError(`Nie udało się zapisać blokady w bazie: ${error.message}`);
              return;
            }
            setSyncError(null);
            void revalidatePublicGallery().catch(() => {});
          });
      }
    },
    [],
  );

  const revalidateSite = useCallback(async () => {
    try {
      await revalidatePublicGallery();
    } catch {
      // Ignoruj w trybie offline / testowym
    }
  }, []);

  const uploadRoomPhotos = useCallback(
    async (roomTypeId: string, files: File[]) => {
      if (files.length === 0) return;
      const supabase = createClient();
      const existingForType = roomPhotos.filter((p) => p.roomTypeId === roomTypeId);
      const hasCover = existingForType.some((p) => p.isCover);
      const startOrder = existingForType.length;

      const rowsToInsert = await Promise.all(
        files.map(async (file, i) => {
          const blob = await compressImageFileToBlob(file, 1800, 0.85);
          const path = `rooms/${roomTypeId}/${crypto.randomUUID()}.jpg`;
          const { error: uploadError } = await supabase.storage
            .from('gallery')
            .upload(path, blob, { contentType: 'image/jpeg', upsert: false });

          if (uploadError) {
            throw new Error(`Błąd wysyłania ${file.name}: ${uploadError.message}`);
          }

          const {
            data: { publicUrl },
          } = supabase.storage.from('gallery').getPublicUrl(path);

          const title = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
          return {
            room_type_id: roomTypeId,
            url: publicUrl,
            storage_path: path,
            alt: title,
            is_cover: !hasCover && i === 0,
            sort_order: startOrder + i,
          };
        }),
      );

      const { data, error } = await supabase
        .from('room_photos')
        .insert(rowsToInsert)
        .select('*');

      if (error) throw error;
      if (data) {
        const inserted = (data as SupabaseRoomPhotoRow[]).map(mapSupabaseRoomPhoto);
        setRoomPhotos((prev) => [...prev, ...inserted]);
      }
      await revalidateSite();
    },
    [roomPhotos, revalidateSite],
  );

  const importRoomPhotos = useCallback(
    async (roomTypeId: string, items: Array<{ url: string; alt: string }>) => {
      if (items.length === 0) return;
      const supabase = createClient();
      const existingForType = roomPhotos.filter((p) => p.roomTypeId === roomTypeId);
      const hasCover = existingForType.some((p) => p.isCover);
      const startOrder = existingForType.length;

      const rowsToInsert = items.map((item, idx) => ({
        room_type_id: roomTypeId,
        url: item.url,
        storage_path: null,
        alt: item.alt,
        is_cover: !hasCover && idx === 0,
        sort_order: startOrder + idx,
      }));

      const { data, error } = await supabase
        .from('room_photos')
        .insert(rowsToInsert)
        .select('*');

      if (error) throw error;
      if (data) {
        const inserted = (data as SupabaseRoomPhotoRow[]).map(mapSupabaseRoomPhoto);
        setRoomPhotos((prev) => [...prev, ...inserted]);
      }
      await revalidateSite();
    },
    [roomPhotos, revalidateSite],
  );

  const setRoomCoverPhoto = useCallback(
    async (roomTypeId: string, photoId: string) => {
      setRoomPhotos((prev) =>
        prev.map((p) =>
          p.roomTypeId === roomTypeId ? { ...p, isCover: p.id === photoId } : p,
        ),
      );
      const supabase = createClient();
      await supabase
        .from('room_photos')
        .update({ is_cover: false })
        .eq('room_type_id', roomTypeId);
      await supabase
        .from('room_photos')
        .update({ is_cover: true })
        .eq('id', photoId);
      await revalidateSite();
    },
    [revalidateSite],
  );

  const reorderRoomPhoto = useCallback(
    async (roomTypeId: string, photoId: string, targetIndex: number) => {
      const list = roomPhotos
        .filter((p) => p.roomTypeId === roomTypeId)
        .sort((a, b) => a.sortOrder - b.sortOrder);
      const currentIdx = list.findIndex((p) => p.id === photoId);
      if (currentIdx === -1) return;
      const clampedTarget = Math.max(0, Math.min(list.length - 1, targetIndex));
      if (currentIdx === clampedTarget) return;

      const reordered = [...list];
      const [moved] = reordered.splice(currentIdx, 1);
      reordered.splice(clampedTarget, 0, moved);

      const updatedOrders = new Map<string, number>();
      reordered.forEach((p, idx) => updatedOrders.set(p.id, idx));

      setRoomPhotos((prev) =>
        prev
          .map((p) =>
            updatedOrders.has(p.id) ? { ...p, sortOrder: updatedOrders.get(p.id)! } : p,
          )
          .sort((a, b) => a.sortOrder - b.sortOrder),
      );

      const supabase = createClient();
      await supabase.from('room_photos').upsert(
        reordered.map((p, idx) => ({
          id: p.id,
          room_type_id: p.roomTypeId,
          url: p.url,
          storage_path: p.storagePath,
          alt: p.alt,
          is_cover: p.isCover,
          sort_order: idx,
        })),
        { onConflict: 'id' },
      );
      await revalidateSite();
    },
    [roomPhotos, revalidateSite],
  );

  const updateRoomPhotoAlt = useCallback(
    async (photoId: string, alt: string) => {
      setRoomPhotos((prev) =>
        prev.map((p) => (p.id === photoId ? { ...p, alt } : p)),
      );
      const supabase = createClient();
      await supabase.from('room_photos').update({ alt }).eq('id', photoId);
      await revalidateSite();
    },
    [revalidateSite],
  );

  const deleteRoomPhoto = useCallback(
    async (photoId: string) => {
      const target = roomPhotos.find((p) => p.id === photoId);
      setRoomPhotos((prev) => prev.filter((p) => p.id !== photoId));
      const supabase = createClient();
      await supabase.from('room_photos').delete().eq('id', photoId);
      if (target?.storagePath) {
        await supabase.storage.from('gallery').remove([target.storagePath]);
      }
      if (target?.isCover) {
        const remaining = roomPhotos
          .filter((p) => p.roomTypeId === target.roomTypeId && p.id !== photoId)
          .sort((a, b) => a.sortOrder - b.sortOrder);
        if (remaining[0]) {
          await supabase
            .from('room_photos')
            .update({ is_cover: true })
            .eq('id', remaining[0].id);
          setRoomPhotos((prev) =>
            prev.map((p) =>
              p.id === remaining[0].id ? { ...p, isCover: true } : p,
            ),
          );
        }
      }
      await revalidateSite();
    },
    [roomPhotos, revalidateSite],
  );

  const addGuest = useCallback((input: GuestInput): Guest => {
    const firstName = input.firstName.trim();
    const lastName = input.lastName.trim();
    const fullName = `${firstName} ${lastName}`.trim();
    const created: Guest = {
      id: generateId('guest'),
      firstName,
      lastName,
      name: fullName,
      phone: input.phone.trim(),
      email: input.email.trim(),
      notes: (input.notes ?? '').trim(),
      createdAt: new Date().toISOString(),
    };

    setGuests((prev) => {
      const normalized = normalizeSearchText(fullName);
      const duplicate = prev.find((g) => normalizeSearchText(g.name) === normalized);
      if (duplicate) return prev;
      return [...prev, created].sort((a, b) => a.name.localeCompare(b.name, 'pl'));
    });

    return created;
  }, []);

  const updateGuest = useCallback((id: string, input: GuestInput) => {
    const firstName = input.firstName.trim();
    const lastName = input.lastName.trim();
    const nextFullName = `${firstName} ${lastName}`.trim();
    const nextPhone = input.phone.trim();
    const nextEmail = input.email.trim();
    const nextNotes = (input.notes ?? '').trim();

    let previousNormalizedName: string | null = null;

    setGuests((prev) => {
      const existing = prev.find((g) => g.id === id);
      if (existing) previousNormalizedName = normalizeSearchText(existing.name);
      return prev
        .map((guest) =>
          guest.id === id
            ? {
                ...guest,
                firstName,
                lastName,
                name: nextFullName,
                phone: nextPhone,
                email: nextEmail,
                notes: nextNotes,
              }
            : guest,
        )
        .sort((a, b) => a.name.localeCompare(b.name, 'pl'));
    });

    setReservations((prev) =>
      prev.map((res) => {
        const isLinked =
          res.guestId === id ||
          (previousNormalizedName !== null &&
            normalizeSearchText(res.guestName) === previousNormalizedName);
        if (!isLinked) return res;
        return {
          ...res,
          guestId: id,
          guestName: nextFullName,
          guestPhone: nextPhone,
        };
      }),
    );
  }, []);

  const deleteGuest = useCallback((id: string) => {
    setGuests((prev) => prev.filter((guest) => guest.id !== id));
    setReservations((prev) =>
      prev.map((res) => (res.guestId === id ? { ...res, guestId: undefined } : res)),
    );
  }, []);

  const syncGuestPhoneFromReservation = useCallback((input: ReservationInput) => {
    const trimmedPhone = input.guestPhone.trim();
    if (!trimmedPhone) return;

    setGuests((prev) => {
      const targetById = input.guestId
        ? prev.find((g) => g.id === input.guestId)
        : undefined;
      const targetByName = !targetById
        ? prev.find(
            (g) => normalizeSearchText(g.name) === normalizeSearchText(input.guestName),
          )
        : undefined;
      const target = targetById ?? targetByName;

      if (!target || target.phone === trimmedPhone) return prev;
      return prev.map((g) => (g.id === target.id ? { ...g, phone: trimmedPhone } : g));
    });
  }, []);

  const addReservation = useCallback(
    (input: ReservationInput): Reservation => {
      const unitLocked =
        input.status === 'checked_in' ? Boolean(input.unitId) || input.unitLocked : input.unitLocked;
      const newId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : generateId('res');
      const created: Reservation = {
        ...input,
        unitLocked,
        finance: input.finance ?? {
          paymentStatus: 'unpaid',
          paidAmount: 0,
          paymentMethod: null,
          paidAt: '',
          invoice: null,
        },
        id: newId,
        createdAt: new Date().toISOString(),
      };
      setReservations((prev) => {
        const next = [...prev, created];
        return reflowReservations(next, units, [created.roomTypeId], roomBlocks).reservations;
      });
      syncGuestPhoneFromReservation(input);

      if (isUuid(created.id)) {
        const supabase = createClient();
        void supabase
          .from('reservations')
          .insert({
            id: created.id,
            room_type_id: created.roomTypeId,
            unit_id: created.unitId,
            unit_locked: created.unitLocked,
            source: created.source,
            guest_name: created.guestName,
            guest_phone: created.guestPhone,
            guests_count: created.guestsCount,
            check_in: created.checkIn,
            check_out: created.checkOut,
            status: created.status,
            notes: created.notes,
            payment_status: created.finance?.paymentStatus ?? 'unpaid',
            paid_amount: created.finance?.paidAmount ?? 0,
            payment_method: created.finance?.paymentMethod ?? null,
            paid_at: created.finance?.paidAt || null,
            invoice: created.finance?.invoice ?? null,
          })
          .then(handleDbResult('Nie udało się zapisać rezerwacji w bazie', true));
      }

      return created;
    },
    [handleDbResult, roomBlocks, syncGuestPhoneFromReservation, units],
  );

  const updateReservation = useCallback(
    (id: string, input: ReservationInput) => {
      const unitLocked =
        input.status === 'checked_in'
          ? Boolean(input.unitId) || input.unitLocked
          : input.unitLocked;
      setReservations((prev) => {
        const existing = prev.find((item) => item.id === id);
        const next = prev.map((item) =>
          item.id === id ? { ...item, ...input, unitLocked } : item,
        );
        const touchedTypes = existing && existing.roomTypeId !== input.roomTypeId
          ? [existing.roomTypeId, input.roomTypeId]
          : [input.roomTypeId];
        return reflowReservations(next, units, touchedTypes, roomBlocks).reservations;
      });
      syncGuestPhoneFromReservation(input);

      if (isUuid(id)) {
        const supabase = createClient();
        void supabase
          .from('reservations')
          .update({
            room_type_id: input.roomTypeId,
            unit_id: input.unitId,
            unit_locked: unitLocked,
            source: input.source,
            guest_name: input.guestName,
            guest_phone: input.guestPhone,
            guests_count: input.guestsCount,
            check_in: input.checkIn,
            check_out: input.checkOut,
            status: input.status,
            notes: input.notes,
          })
          .eq('id', id)
          .then(handleDbResult('Nie udało się zaktualizować rezerwacji w bazie', true));
      }
    },
    [handleDbResult, roomBlocks, syncGuestPhoneFromReservation, units],
  );

  const updateReservationFinance = useCallback(
    async (
      id: string,
      finance: ReservationFinance,
    ): Promise<{ ok: boolean; error?: string }> => {
      const existing = reservationsRef.current.find((item) => item.id === id);
      const nextStatus = existing
        ? syncReservationStatusWithPayment(existing.status, finance.paymentStatus)
        : undefined;

      setReservations((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                status: syncReservationStatusWithPayment(item.status, finance.paymentStatus),
                finance,
              }
            : item,
        ),
      );
      if (isUuid(id)) {
        const supabase = createClient();
        const { error } = await supabase
          .from('reservations')
          .update({
            ...(nextStatus ? { status: nextStatus } : {}),
            payment_status: finance.paymentStatus,
            paid_amount: finance.paidAmount,
            payment_method: finance.paymentMethod,
            paid_at: finance.paidAt || null,
            invoice: finance.invoice ?? null,
          })
          .eq('id', id);

        if (error) {
          const message = `Nie udało się zapisać płatności w bazie: ${error.message}`;
          setSyncError(message);
          return { ok: false, error: message };
        }
        setSyncError(null);
      }
      return { ok: true };
    },
    [],
  );

  const deleteReservation = useCallback(
    (id: string) => {
      setReservations((prev) => {
        const target = prev.find((item) => item.id === id);
        const next = prev.filter((item) => item.id !== id);
        if (!target) return next;
        return reflowReservations(next, units, [target.roomTypeId], roomBlocks).reservations;
      });
      if (isUuid(id)) {
        const supabase = createClient();
        void supabase
          .from('reservations')
          .delete()
          .eq('id', id)
          .then(handleDbResult('Nie udało się usunąć rezerwacji z bazy', true));
      }
    },
    [handleDbResult, roomBlocks, units],
  );

  const reflowAll = useCallback(() => {
    setReservations((prev) => reflowReservations(prev, units, undefined, roomBlocks).reservations);
  }, [roomBlocks, units]);

  return {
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
    reflowAll,
  };
}
