import {
  AlertCircle,
  BedDouble,
  Check,
  Maximize2,
  Minus,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  BED_TYPE_LABELS,
  formatUnitName,
  getAmenityLabel,
  ROOM_AMENITY_LABELS,
  type BedType,
  type BuiltInRoomAmenity,
  type CustomAmenity,
  type DailyRatesMap,
  type Reservation,
  type RoomAmenity,
  type RoomBedConfig,
  type RoomCategory,
  type RoomType,
  type RoomTypeInput,
  type Unit,
  type UnitInput,
} from '../types/schedule';
import { addDays, formatCurrencyPl, todayIso } from '../utils/dateUtils';

interface RoomDetailViewProps {
  mode: 'create' | 'edit';
  roomType?: RoomType;
  units: Unit[];
  reservations: Reservation[];
  dailyRates: DailyRatesMap;
  customAmenities: CustomAmenity[];
  onSetRateRange: (
    roomTypeId: string,
    startIso: string,
    endIsoInclusive: string,
    price: number | null,
  ) => void;
  onClearAllDailyRates: (roomTypeId: string) => void;
  onAddCustomAmenity: (label: string) => { id: string; label: string };
  onDeleteCustomAmenity: (id: string) => void;
  onSaveType: (input: RoomTypeInput, editId?: string) => void;
  onDeleteType: (id: string) => void;
  onAddUnit: (input: UnitInput) => void;
  onUpdateUnit: (id: string, patch: Partial<Omit<Unit, 'id' | 'roomTypeId'>>) => void;
  onDeleteUnit: (id: string) => void;
  onCancel: () => void;
}

const CATEGORIES: RoomCategory[] = ['2-osobowy', '3-osobowy', 'Apartament', 'Domek'];
const FLOORS = ['Parter', 'I piętro', 'II piętro', 'Poddasze', 'Ogród'];
const ALL_BED_TYPES = Object.keys(BED_TYPE_LABELS) as BedType[];
const BUILT_IN_AMENITIES = Object.keys(ROOM_AMENITY_LABELS) as BuiltInRoomAmenity[];

function UnitRow({
  unit,
  category,
  hasLockedRes,
  onUpdateUnit,
  onDeleteUnit,
}: {
  unit: Unit;
  category: RoomCategory;
  hasLockedRes: boolean;
  onUpdateUnit: (id: string, patch: Partial<Omit<Unit, 'id' | 'roomTypeId'>>) => void;
  onDeleteUnit: (id: string) => void;
}) {
  const [labelDraft, setLabelDraft] = useState(unit.label);

  useEffect(() => {
    setLabelDraft(unit.label);
  }, [unit.label]);

  const commitLabel = () => {
    const trimmed = labelDraft.trim();
    if (!trimmed) {
      setLabelDraft(unit.label);
      return;
    }
    if (trimmed !== unit.label) {
      onUpdateUnit(unit.id, { label: trimmed });
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-stone-500">
          {category === 'Apartament' ? 'Apartament' : category === 'Domek' ? 'Domek' : 'Pokój'}
        </span>
        <input
          type="text"
          aria-label={`Nazwa / numer dla ${formatUnitName(unit.label, category)}`}
          value={labelDraft}
          onChange={(e) => setLabelDraft(e.target.value)}
          onBlur={commitLabel}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commitLabel();
              (e.currentTarget as HTMLInputElement).blur();
            }
          }}
          className="h-7 w-28 rounded border border-stone-200 bg-white px-2 text-sm font-semibold text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none"
        />
        <input
          type="number"
          min={1}
          placeholder="Beds24 unitId"
          aria-label={`Beds24 unitId dla pokoju ${unit.label}`}
          value={unit.beds24UnitId ?? ''}
          onChange={(e) => {
            const val = Number(e.target.value);
            onUpdateUnit(unit.id, {
              beds24UnitId:
                e.target.value && Number.isFinite(val) && val > 0 ? val : undefined,
            });
          }}
          className="h-7 w-28 rounded border border-stone-200 bg-stone-50 px-2 text-xs text-stone-700 placeholder:text-stone-400 tabular-nums"
        />
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onUpdateUnit(unit.id, { active: !unit.active })}
          className={`h-7 rounded-full px-2.5 text-[11px] font-medium transition ${
            unit.active
              ? 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
              : 'bg-stone-200 text-stone-600 hover:bg-stone-300'
          }`}
        >
          {unit.active ? 'Aktywny' : 'Wyłączony'}
        </button>
        <button
          type="button"
          disabled={hasLockedRes}
          title={
            hasLockedRes
              ? 'Pokój ma przypięte rezerwacje'
              : `Usuń pokój ${unit.label}`
          }
          onClick={() => onDeleteUnit(unit.id)}
          className="grid h-7 w-7 place-items-center rounded text-stone-400 hover:bg-red-50 hover:text-red-700 disabled:opacity-35"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function RoomDetailView({
  mode,
  roomType,
  units,
  reservations,
  dailyRates,
  customAmenities,
  onSetRateRange,
  onClearAllDailyRates,
  onAddCustomAmenity,
  onDeleteCustomAmenity,
  onSaveType,
  onDeleteType,
  onAddUnit,
  onUpdateUnit,
  onDeleteUnit,
  onCancel,
}: RoomDetailViewProps) {
  const isEdit = mode === 'edit' && Boolean(roomType);

  const [name, setName] = useState(roomType?.name ?? '');
  const [category, setCategory] = useState<RoomCategory>(roomType?.category ?? '2-osobowy');
  const [capacity, setCapacity] = useState(roomType?.capacity ?? 2);
  const [pricePerNight, setPricePerNight] = useState(roomType?.pricePerNight ?? 300);
  const [areaSqm, setAreaSqm] = useState(roomType?.areaSqm ?? 22);
  const [shortDescription, setShortDescription] = useState(roomType?.shortDescription ?? '');
  const [description, setDescription] = useState(roomType?.description ?? '');
  const [beds, setBeds] = useState<RoomBedConfig[]>(
    roomType?.beds ?? [{ type: 'double', count: 1 }],
  );
  const [amenities, setAmenities] = useState<RoomAmenity[]>(
    roomType?.amenities ?? ['wifi', 'private_bathroom', 'parking'],
  );
  const [beds24RoomId, setBeds24RoomId] = useState(
    roomType?.beds24RoomId ? String(roomType.beds24RoomId) : '',
  );

  const [newAmenityInput, setNewAmenityInput] = useState('');
  const [newUnitLabel, setNewUnitLabel] = useState('');
  const [newUnitFloor, setNewUnitFloor] = useState('Parter');
  const [submittedOnce, setSubmittedOnce] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [rateFrom, setRateFrom] = useState(() => todayIso());
  const [rateTo, setRateTo] = useState(() => addDays(todayIso(), 6));
  const [rangePrice, setRangePrice] = useState(roomType?.pricePerNight ?? 300);
  const [rateNotice, setRateNotice] = useState<string | null>(null);

  useEffect(() => {
    setName(roomType?.name ?? '');
    setCategory(roomType?.category ?? '2-osobowy');
    setCapacity(roomType?.capacity ?? 2);
    setPricePerNight(roomType?.pricePerNight ?? 300);
    setAreaSqm(roomType?.areaSqm ?? 22);
    setShortDescription(roomType?.shortDescription ?? '');
    setDescription(roomType?.description ?? '');
    setBeds(roomType?.beds ?? [{ type: 'double', count: 1 }]);
    setAmenities(roomType?.amenities ?? ['wifi', 'private_bathroom', 'parking']);
    setBeds24RoomId(roomType?.beds24RoomId ? String(roomType.beds24RoomId) : '');
    setNewUnitLabel('');
    setSubmittedOnce(false);
    setSavedNotice(false);
    setConfirmDelete(false);
    setRangePrice(roomType?.pricePerNight ?? 300);
    setRateNotice(null);
  }, [roomType, mode]);

  const customRatesCount = useMemo(() => {
    if (!roomType) return 0;
    return Object.keys(dailyRates[roomType.id] ?? {}).length;
  }, [dailyRates, roomType]);

  const typeUnits = useMemo(
    () => (roomType ? units.filter((u) => u.roomTypeId === roomType.id) : []),
    [roomType, units],
  );

  const hasReservationsForType = useMemo(
    () => Boolean(roomType && reservations.some((r) => r.roomTypeId === roomType.id)),
    [roomType, reservations],
  );

  const validationError = useMemo(() => {
    if (!name.trim()) return 'Podaj nazwę typu pokoju.';
    if (capacity < 1) return 'Pojemność musi wynosić co najmniej 1 osobę.';
    if (pricePerNight < 1) return 'Cena za noc musi być większa niż 0 zł.';
    if (areaSqm < 1) return 'Metraż musi być większy niż 0 m².';
    return null;
  }, [name, capacity, pricePerNight, areaSqm]);

  const toggleAmenity = (key: RoomAmenity) => {
    setAmenities((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    );
  };

  const handleAddCustomAmenity = () => {
    const trimmed = newAmenityInput.trim();
    if (!trimmed) return;
    const created = onAddCustomAmenity(trimmed);
    setAmenities((prev) => (prev.includes(created.id) ? prev : [...prev, created.id]));
    setNewAmenityInput('');
  };

  const setBedCount = (type: BedType, count: number) => {
    setBeds((prev) => {
      const clamped = Math.max(0, Math.min(10, count));
      const existing = prev.find((b) => b.type === type);
      if (clamped === 0) return prev.filter((b) => b.type !== type);
      if (existing) return prev.map((b) => (b.type === type ? { ...b, count: clamped } : b));
      return [...prev, { type, count: clamped }];
    });
  };

  const getBedCount = (type: BedType) => beds.find((b) => b.type === type)?.count ?? 0;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSubmittedOnce(true);
    if (validationError) return;

    const parsedBeds24 = Number(beds24RoomId.trim());
    onSaveType(
      {
        name: name.trim(),
        category,
        capacity,
        pricePerNight,
        areaSqm,
        shortDescription: shortDescription.trim(),
        description: description.trim(),
        beds,
        amenities,
        beds24RoomId:
          beds24RoomId.trim() && Number.isFinite(parsedBeds24) && parsedBeds24 > 0
            ? parsedBeds24
            : undefined,
      },
      roomType?.id,
    );
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleCreateUnit = () => {
    if (!roomType || !newUnitLabel.trim()) return;
    onAddUnit({
      roomTypeId: roomType.id,
      label: newUnitLabel.trim(),
      floor: newUnitFloor,
      active: true,
    });
    setNewUnitLabel('');
  };

  const totalBedsCount = beds.reduce((sum, b) => sum + b.count, 0);
  const activeUnitsCount = typeUnits.filter((u) => u.active).length;

  return (
    <form
      onSubmit={handleSubmit}
      className="schedule-scroll flex-1 overflow-y-auto bg-stone-50 pb-28 sm:pb-10"
    >
      <div className="mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-7">
        {/* Pasek statusu */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-brand text-xl font-bold tracking-tight text-stone-900 sm:text-2xl">
              {isEdit ? roomType?.name : 'Nowy typ pokoju'}
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              {isEdit
                ? 'Ustawienia typu, cennik bazowy, jednostki fizyczne i powiązanie z Beds24.'
                : 'Zdefiniuj typ pokoju. Po utworzeniu dodasz do niego konkretne numery pokoi.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {savedNotice && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-800">
                <Check className="h-3.5 w-3.5" />
                Zapisano zmiany
              </span>
            )}
            <button
              type="button"
              onClick={onCancel}
              className="h-9 rounded-lg border border-stone-200 bg-white px-3.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50"
            >
              Anuluj
            </button>
            <button
              type="submit"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-xs font-medium text-white transition hover:bg-emerald-800"
            >
              <Check className="h-3.5 w-3.5" />
              {isEdit ? 'Zapisz zmiany' : 'Utwórz typ'}
            </button>
          </div>
        </div>

        {submittedOnce && validationError && (
          <div
            role="alert"
            className="mb-5 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
            <span>{validationError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-6">
            {/* Podstawowe dane */}
            <section className="rounded-xl border border-stone-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-stone-900">Podstawowe informacje</h3>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="type-name" className="mb-1 block text-xs font-medium text-stone-700">
                    Nazwa typu *
                  </label>
                  <input
                    id="type-name"
                    type="text"
                    required
                    placeholder="np. Pokój 2-osobowy"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-10 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  />
                </div>

                <div>
                  <label htmlFor="type-category" className="mb-1 block text-xs font-medium text-stone-700">
                    Kategoria
                  </label>
                  <select
                    id="type-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as RoomCategory)}
                    className="h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="type-beds24" className="mb-1 block text-xs font-medium text-stone-700">
                    Beds24 Room ID (opcjonalnie)
                  </label>
                  <input
                    id="type-beds24"
                    type="number"
                    min={1}
                    placeholder="np. 412901"
                    value={beds24RoomId}
                    onChange={(e) => setBeds24RoomId(e.target.value)}
                    className="h-10 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 placeholder:text-stone-400 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  />
                </div>

                <div>
                  <label htmlFor="type-capacity" className="mb-1 block text-xs font-medium text-stone-700">
                    Maks. liczba gości
                  </label>
                  <input
                    id="type-capacity"
                    type="number"
                    min={1}
                    max={16}
                    value={capacity}
                    onChange={(e) => setCapacity(Math.max(1, Number(e.target.value) || 1))}
                    className="h-10 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  />
                </div>

                <div>
                  <label htmlFor="type-area" className="mb-1 block text-xs font-medium text-stone-700">
                    Powierzchnia (m²)
                  </label>
                  <input
                    id="type-area"
                    type="number"
                    min={5}
                    max={300}
                    value={areaSqm}
                    onChange={(e) => setAreaSqm(Math.max(1, Number(e.target.value) || 1))}
                    className="h-10 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  />
                </div>

                <div className="sm:col-span-2">
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="type-price" className="block text-xs font-medium text-stone-700">
                      Globalna cena bazowa za noc (zł)
                    </label>
                    {isEdit && roomType && customRatesCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          onClearAllDailyRates(roomType.id);
                          setRateNotice(
                            `Przywrócono globalną cenę ${pricePerNight} zł dla wszystkich dni.`,
                          );
                        }}
                        className="text-[11px] font-medium text-amber-700 hover:underline"
                      >
                        Zastosuj globalnie (usuń {customRatesCount} wyjątków)
                      </button>
                    )}
                  </div>
                  <input
                    id="type-price"
                    type="number"
                    min={1}
                    step={1}
                    value={pricePerNight}
                    onChange={(e) => setPricePerNight(Math.max(1, Number(e.target.value) || 1))}
                    className="h-10 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  />
                  <p className="mt-1 text-[11px] text-stone-500">
                    Obowiązuje dla wszystkich pokoi tego typu, chyba że ustawisz inną cenę dla wybranych dni poniżej.
                  </p>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="type-short" className="mb-1 block text-xs font-medium text-stone-700">
                    Krótki opis
                  </label>
                  <input
                    id="type-short"
                    type="text"
                    placeholder="Jedno zdanie podsumowujące typ pokoju..."
                    value={shortDescription}
                    onChange={(e) => setShortDescription(e.target.value)}
                    className="h-10 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="type-desc" className="mb-1 block text-xs font-medium text-stone-700">
                    Pełny opis
                  </label>
                  <textarea
                    id="type-desc"
                    rows={3}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full resize-none rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  />
                </div>
              </div>
            </section>

            {/* Edycja cen dla wybranych dni */}
            {isEdit && roomType && (
              <section className="rounded-xl border border-stone-200 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-stone-900">
                      Edycja cen dla wybranych dni
                    </h3>
                    <p className="mt-0.5 text-xs text-stone-500">
                      Ustaw stawkę sezonową lub przywróć globalną cenę bazową dla wybranego zakresu dat.
                    </p>
                  </div>
                  {customRatesCount > 0 && (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 tabular-nums">
                      {customRatesCount} dni z własną ceną
                    </span>
                  )}
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block text-xs font-medium text-stone-700">
                    Od dnia
                    <input
                      type="date"
                      value={rateFrom}
                      onChange={(e) => {
                        const next = e.target.value;
                        setRateFrom(next);
                        if (rateTo < next) setRateTo(next);
                      }}
                      className="mt-1 h-9 w-full rounded-lg border border-stone-300 px-2.5 text-xs text-stone-900 focus:border-emerald-700 focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs font-medium text-stone-700">
                    Do dnia
                    <input
                      type="date"
                      min={rateFrom}
                      value={rateTo}
                      onChange={(e) => setRateTo(e.target.value)}
                      className="mt-1 h-9 w-full rounded-lg border border-stone-300 px-2.5 text-xs text-stone-900 focus:border-emerald-700 focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs font-medium text-stone-700">
                    Cena za noc (zł)
                    <input
                      type="number"
                      min={1}
                      step={1}
                      value={rangePrice}
                      onChange={(e) => setRangePrice(Math.max(1, Number(e.target.value) || 1))}
                      className="mt-1 h-9 w-full rounded-lg border border-stone-300 px-2.5 text-xs font-semibold text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none"
                    />
                  </label>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5 tabular-nums">
                    {[
                      { label: '-10%', mult: 0.9 },
                      { label: 'Globalna', mult: 1 },
                      { label: '+20%', mult: 1.2 },
                      { label: '+50%', mult: 1.5 },
                    ].map(({ label, mult }) => {
                      const preset = Math.round(pricePerNight * mult);
                      return (
                        <button
                          key={label}
                          type="button"
                          onClick={() => setRangePrice(preset)}
                          className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-[11px] font-medium text-stone-700 transition hover:border-emerald-700/40 hover:bg-emerald-50 hover:text-emerald-900"
                        >
                          {label} ({preset} zł)
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onSetRateRange(roomType.id, rateFrom, rateTo, null);
                        setRateNotice(`Przywrócono cenę globalną dla zakresu ${rateFrom} – ${rateTo}.`);
                      }}
                      className="h-8 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 transition hover:bg-stone-50"
                    >
                      Przywróć globalną
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onSetRateRange(roomType.id, rateFrom, rateTo, rangePrice);
                        setRateNotice(`Zapisano cenę ${rangePrice} zł/noc dla ${rateFrom} – ${rateTo}.`);
                      }}
                      className="h-8 rounded-lg bg-emerald-700 px-3.5 text-xs font-medium text-white transition hover:bg-emerald-800"
                    >
                      Ustaw cenę
                    </button>
                  </div>
                </div>

                {rateNotice && (
                  <p className="mt-2.5 text-xs font-medium text-emerald-700">{rateNotice}</p>
                )}
              </section>
            )}

            {/* Pokoje fizyczne (jednostki) */}
            <section className="rounded-xl border border-stone-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-stone-900">
                    Pokoje fizyczne ({activeUnitsCount} aktywnych / {typeUnits.length} łącznie)
                  </h3>
                  <p className="mt-0.5 text-xs text-stone-500">
                    Liczba aktywnych jednostek definiuje dostępną pulę (`qty`) w Beds24 i na grafiku.
                  </p>
                </div>
              </div>

              {!isEdit ? (
                <p className="mt-3 rounded-lg bg-stone-50 px-3 py-2.5 text-xs text-stone-500">
                  Zapisz najpierw nowy typ pokoju, aby dodać do niego fizyczne numery pokoi.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  <div className="divide-y divide-stone-100 rounded-lg border border-stone-200">
                    {typeUnits.length === 0 ? (
                      <p className="px-3.5 py-3 text-xs text-stone-500">
                        Brak pokoi przypisanych do tego typu.
                      </p>
                    ) : (
                      typeUnits.map((unit) => {
                        const unitHasLockedRes = reservations.some(
                          (r) => r.unitId === unit.id && r.unitLocked,
                        );
                        return (
                          <UnitRow
                            key={unit.id}
                            unit={unit}
                            category={category}
                            hasLockedRes={unitHasLockedRes}
                            onUpdateUnit={onUpdateUnit}
                            onDeleteUnit={onDeleteUnit}
                          />
                        );
                      })
                    )}
                  </div>

                  {/* Dodanie nowej jednostki */}
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={newUnitLabel}
                      onChange={(e) => setNewUnitLabel(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleCreateUnit();
                        }
                      }}
                      placeholder="Numer / nazwa (np. 104)"
                      className="h-9 w-44 rounded-lg border border-stone-300 px-3 text-xs text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={!newUnitLabel.trim()}
                      onClick={handleCreateUnit}
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 text-xs font-medium text-stone-800 hover:bg-stone-50 disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Dodaj pokój
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Łóżka */}
            <section className="rounded-xl border border-stone-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-stone-900">Konfiguracja łóżek</h3>
              <div className="mt-3 divide-y divide-stone-100 rounded-lg border border-stone-200">
                {ALL_BED_TYPES.map((type) => {
                  const count = getBedCount(type);
                  return (
                    <div key={type} className="flex items-center justify-between px-3.5 py-2.5">
                      <span className="text-sm text-stone-800">{BED_TYPE_LABELS[type]}</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setBedCount(type, count - 1)}
                          disabled={count === 0}
                          className="grid h-7 w-7 place-items-center rounded-md border border-stone-200 text-stone-600 hover:bg-stone-50 disabled:opacity-35"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-6 text-center text-sm font-medium tabular-nums">
                          {count}
                        </span>
                        <button
                          type="button"
                          onClick={() => setBedCount(type, count + 1)}
                          className="grid h-7 w-7 place-items-center rounded-md border border-stone-200 text-stone-600 hover:bg-stone-50"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Udogodnienia */}
            <section className="rounded-xl border border-stone-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-stone-900">Udogodnienia</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {BUILT_IN_AMENITIES.map((key) => {
                  const active = amenities.includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggleAmenity(key)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                        active
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                          : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300'
                      }`}
                    >
                      {active && <Check className="h-3 w-3 text-emerald-700" />}
                      {ROOM_AMENITY_LABELS[key]}
                    </button>
                  );
                })}

                {customAmenities.map((item) => {
                  const active = amenities.includes(item.id);
                  return (
                    <span key={item.id} className="inline-flex items-center">
                      <button
                        type="button"
                        onClick={() => toggleAmenity(item.id)}
                        className={`inline-flex items-center gap-1 rounded-l-full border py-1.5 pr-2 pl-3 text-xs font-medium transition ${
                          active
                            ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                            : 'border-stone-200 bg-white text-stone-600'
                        }`}
                      >
                        {item.label}
                      </button>
                      <button
                        type="button"
                        aria-label={`Usuń ${item.label}`}
                        onClick={() => onDeleteCustomAmenity(item.id)}
                        className="inline-flex items-center rounded-r-full border border-l-0 border-stone-200 bg-white px-2 py-1.5 text-stone-400 hover:bg-red-50 hover:text-red-700"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  );
                })}
              </div>

              <div className="mt-4 flex gap-2">
                <input
                  type="text"
                  value={newAmenityInput}
                  onChange={(e) => setNewAmenityInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomAmenity();
                    }
                  }}
                  placeholder="Dodaj własne udogodnienie..."
                  className="h-9 flex-1 rounded-lg border border-stone-300 px-3 text-xs text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!newAmenityInput.trim()}
                  onClick={handleAddCustomAmenity}
                  className="h-9 rounded-lg border border-stone-300 bg-white px-3 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50"
                >
                  Dodaj
                </button>
              </div>
            </section>
          </div>

          {/* Prawa kolumna: Podsumowanie + usuwanie */}
          <aside className="space-y-4">
            <div className="rounded-xl border border-stone-200 bg-white p-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-600">
                Podgląd typu
              </p>
              <h4 className="mt-1 font-brand text-lg font-bold text-stone-900">
                {name.trim() || 'Nowy typ pokoju'}
              </h4>
              <p className="mt-1 text-xs text-stone-500">
                {shortDescription.trim() || 'Brak krótkiego opisu.'}
              </p>

              <div className="mt-4 space-y-2 border-t border-stone-100 pt-3 text-xs text-stone-600 tabular-nums">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-stone-400" />
                    Pojemność
                  </span>
                  <strong className="font-semibold text-stone-900">do {capacity} os.</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Maximize2 className="h-3.5 w-3.5 text-stone-400" />
                    Metraż
                  </span>
                  <strong className="font-semibold text-stone-900">{areaSqm} m²</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <BedDouble className="h-3.5 w-3.5 text-stone-400" />
                    Łóżka
                  </span>
                  <strong className="font-semibold text-stone-900">{totalBedsCount}</strong>
                </div>
              </div>

              <div className="mt-4 border-t border-stone-100 pt-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-stone-500">Cena bazowa</span>
                  <span className="text-base font-bold text-stone-900 tabular-nums">
                    {formatCurrencyPl(pricePerNight)}{' '}
                    <span className="text-xs font-normal text-stone-500">/ noc</span>
                  </span>
                </div>
              </div>

              {amenities.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-stone-100 pt-3">
                  {amenities.slice(0, 6).map((key) => (
                    <span
                      key={key}
                      className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-700"
                    >
                      {getAmenityLabel(key, customAmenities)}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {isEdit && roomType && (
              <div className="rounded-xl border border-stone-200 bg-white p-4">
                {hasReservationsForType ? (
                  <p className="text-xs text-stone-500">
                    Nie można usunąć typu, ponieważ ma przypisane rezerwacje w harmonogramie.
                  </p>
                ) : confirmDelete ? (
                  <div className="space-y-2.5">
                    <p className="text-xs font-medium text-red-700">
                      Usunąć typ „{roomType.name}” oraz jego {typeUnits.length} jednostek?
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="h-8 flex-1 rounded-lg border border-stone-200 text-xs font-medium text-stone-700 hover:bg-stone-50"
                      >
                        Anuluj
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteType(roomType.id)}
                        className="h-8 flex-1 rounded-lg bg-red-700 text-xs font-medium text-white hover:bg-red-800"
                      >
                        Usuń
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50/50 text-xs font-medium text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Usuń typ pokoju
                  </button>
                )}
              </div>
            )}
          </aside>
        </div>
      </div>
    </form>
  );
}
