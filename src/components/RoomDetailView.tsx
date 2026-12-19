import {
  AlertCircle,
  BedDouble,
  Check,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Link2,
  Maximize2,
  Minus,
  Plus,
  Star,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  BED_TYPE_LABELS,
  getAmenityLabel,
  ROOM_AMENITY_LABELS,
  type BedType,
  type BuiltInRoomAmenity,
  type CustomAmenity,
  type Room,
  type RoomAmenity,
  type RoomBedConfig,
  type RoomCategory,
  type RoomInput,
  type RoomPhoto,
} from '../types/schedule';
import { formatCurrencyPl } from '../utils/dateUtils';
import { compressImageFileToDataUrl } from '../utils/imageUpload';

interface RoomDetailViewProps {
  mode: 'create' | 'edit';
  room?: Room;
  customAmenities: CustomAmenity[];
  hasReservationsForRoom: boolean;
  onAddCustomAmenity: (label: string) => { id: string; label: string };
  onDeleteCustomAmenity: (id: string) => void;
  onSave: (input: RoomInput, editId?: string) => void;
  onDelete: (id: string) => void;
  onCancel: () => void;
}

const CATEGORIES: RoomCategory[] = ['2-osobowy', '3-osobowy', 'Apartament', 'Domek'];
const FLOORS = ['Parter', 'I piętro', 'II piętro', 'Poddasze', 'Ogród'];
const ALL_BED_TYPES = Object.keys(BED_TYPE_LABELS) as BedType[];
const BUILT_IN_AMENITIES = Object.keys(ROOM_AMENITY_LABELS) as BuiltInRoomAmenity[];

function createPhotoId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `photo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function RoomDetailView({
  mode,
  room,
  customAmenities,
  hasReservationsForRoom,
  onAddCustomAmenity,
  onDeleteCustomAmenity,
  onSave,
  onDelete,
  onCancel,
}: RoomDetailViewProps) {
  const isEdit = mode === 'edit' && Boolean(room);

  const [name, setName] = useState(room?.name ?? '');
  const [category, setCategory] = useState<RoomCategory>(room?.category ?? '2-osobowy');
  const [capacity, setCapacity] = useState(room?.capacity ?? 2);
  const [pricePerNight, setPricePerNight] = useState(room?.pricePerNight ?? 300);
  const [areaSqm, setAreaSqm] = useState(room?.areaSqm ?? 22);
  const [floor, setFloor] = useState(room?.floor ?? 'Parter');
  const [shortDescription, setShortDescription] = useState(room?.shortDescription ?? '');
  const [description, setDescription] = useState(room?.description ?? '');
  const [beds, setBeds] = useState<RoomBedConfig[]>(
    room?.beds ?? [{ type: 'double', count: 1 }],
  );
  const [amenities, setAmenities] = useState<RoomAmenity[]>(
    room?.amenities ?? ['wifi', 'private_bathroom', 'parking'],
  );
  const [photos, setPhotos] = useState<RoomPhoto[]>(room?.photos ?? []);

  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [newAmenityInput, setNewAmenityInput] = useState('');
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [submittedOnce, setSubmittedOnce] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(room?.name ?? '');
    setCategory(room?.category ?? '2-osobowy');
    setCapacity(room?.capacity ?? 2);
    setPricePerNight(room?.pricePerNight ?? 300);
    setAreaSqm(room?.areaSqm ?? 22);
    setFloor(room?.floor ?? 'Parter');
    setShortDescription(room?.shortDescription ?? '');
    setDescription(room?.description ?? '');
    setBeds(room?.beds ?? [{ type: 'double', count: 1 }]);
    setAmenities(room?.amenities ?? ['wifi', 'private_bathroom', 'parking']);
    setPhotos(room?.photos ?? []);
    setPhotoUrlInput('');
    setPhotoError(null);
    setSubmittedOnce(false);
    setSavedNotice(false);
    setConfirmDelete(false);
  }, [mode, room?.id]);

  const validationError = useMemo(() => {
    if (!name.trim()) return 'Podaj nazwę lub numer pokoju (np. Pokój 104 — Róża).';
    if (capacity < 1) return 'Liczba miejsc musi wynosić co najmniej 1.';
    if (pricePerNight < 1) return 'Cena za noc musi być większa od 0 zł.';
    if (areaSqm < 1) return 'Podaj metraż pokoju w m².';
    return null;
  }, [name, capacity, pricePerNight, areaSqm]);

  const getBedCount = (type: BedType): number =>
    beds.find((b) => b.type === type)?.count ?? 0;

  const adjustBedCount = (type: BedType, delta: -1 | 1) => {
    setSavedNotice(false);
    setBeds((prev) => {
      const current = prev.find((b) => b.type === type)?.count ?? 0;
      const nextCount = Math.max(0, Math.min(8, current + delta));
      const others = prev.filter((b) => b.type !== type);
      return nextCount > 0 ? [...others, { type, count: nextCount }] : others;
    });
  };

  const toggleAmenity = (key: RoomAmenity) => {
    setSavedNotice(false);
    setAmenities((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    );
  };

  const handleAddCustomAmenity = () => {
    const trimmed = newAmenityInput.trim();
    if (!trimmed) return;
    const added = onAddCustomAmenity(trimmed);
    setAmenities((prev) => (prev.includes(added.id) ? prev : [...prev, added.id]));
    setNewAmenityInput('');
    setSavedNotice(false);
  };

  const handleRemoveCustomAmenity = (id: string) => {
    setAmenities((prev) => prev.filter((item) => item !== id));
    onDeleteCustomAmenity(id);
    setSavedNotice(false);
  };

  const handleFileSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setPhotoError(null);
    setUploadingPhotos(true);
    try {
      const added: RoomPhoto[] = [];
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) continue;
        const dataUrl = await compressImageFileToDataUrl(file);
        added.push({
          id: createPhotoId(),
          url: dataUrl,
          isCover: false,
        });
      }

      if (added.length > 0) {
        setPhotos((prev) => {
          const merged = [...prev, ...added];
          if (!merged.some((p) => p.isCover)) {
            merged[0] = { ...merged[0], isCover: true };
          }
          return merged;
        });
        setSavedNotice(false);
      }
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'Nie udało się dodać wybranych zdjęć.',
      );
    } finally {
      setUploadingPhotos(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddPhotoUrl = () => {
    const trimmed = photoUrlInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\/.+/i.test(trimmed)) {
      setPhotoError('Adres zdjęcia powinien zaczynać się od http:// lub https://');
      return;
    }
    setPhotoError(null);
    setPhotos((prev) => [
      ...prev,
      {
        id: createPhotoId(),
        url: trimmed,
        isCover: prev.length === 0,
      },
    ]);
    setPhotoUrlInput('');
    setSavedNotice(false);
  };

  const handleSetCover = (id: string) => {
    setPhotos((prev) => prev.map((p) => ({ ...p, isCover: p.id === id })));
    setSavedNotice(false);
  };

  const handleMovePhoto = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    setPhotos((prev) => {
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
    setSavedNotice(false);
  };

  const handleRemovePhoto = (id: string) => {
    setPhotos((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (next.length > 0 && !next.some((p) => p.isCover)) {
        next[0] = { ...next[0], isCover: true };
      }
      return next;
    });
    setSavedNotice(false);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSubmittedOnce(true);
    if (validationError) return;

    onSave(
      {
        name: name.trim(),
        category,
        capacity,
        pricePerNight,
        floor: floor.trim() || 'Parter',
        areaSqm,
        shortDescription: shortDescription.trim(),
        description: description.trim(),
        beds: beds.filter((b) => b.count > 0),
        amenities,
        photos,
      },
      room?.id,
    );
    if (isEdit) {
      setSavedNotice(true);
    }
  };

  const coverPhoto = photos.find((p) => p.isCover) ?? photos[0] ?? null;

  return (
    <div className="schedule-scroll flex-1 overflow-auto bg-white pb-28 sm:pb-10">
      <div className="grid grid-cols-1 divide-y divide-stone-200 xl:grid-cols-[1fr_380px] xl:divide-x xl:divide-y-0">
        {/* Lewa kolumna: Pełny formularz redakcyjny pokoju */}
        <form
          onSubmit={handleSubmit}
          onChange={() => {
            if (savedNotice) setSavedNotice(false);
          }}
          className="divide-y divide-stone-200"
        >
          {submittedOnce && validationError && (
            <div className="px-4 py-3 sm:px-6">
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span className="font-medium">{validationError}</span>
              </div>
            </div>
          )}

          {/* Sekcja 1: Dane podstawowe i opisy na stronę */}
          <section className="space-y-4 px-4 py-5 sm:px-6">
            <div>
              <h2 className="text-sm font-semibold text-stone-900">
                Dane podstawowe i opis na stronę
              </h2>
              <p className="mt-0.5 text-xs text-stone-500">
                Te informacje będą widoczne zarówno w harmonogramie, jak i na karcie pokoju w systemie rezerwacji online.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label
                  htmlFor="room-edit-name"
                  className="mb-1 block text-xs font-medium text-stone-700"
                >
                  Nazwa pokoju *
                </label>
                <input
                  id="room-edit-name"
                  type="text"
                  placeholder="np. Pokój 104 — Róża"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-10 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>

              <div className="sm:col-span-2">
                <div className="mb-1.5 text-xs font-medium text-stone-700">Typ obiektu</div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {CATEGORIES.map((cat) => {
                    const active = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setCategory(cat);
                          if (cat === '2-osobowy') setCapacity(2);
                          else if (cat === '3-osobowy') setCapacity(3);
                          else if (cat === 'Apartament' && capacity < 4) setCapacity(4);
                          else if (cat === 'Domek' && capacity < 5) setCapacity(6);
                          setSavedNotice(false);
                        }}
                        className={`h-9 rounded-lg border text-xs font-medium transition ${
                          active
                            ? 'border-stone-900 bg-stone-900 text-white'
                            : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="room-edit-capacity"
                  className="mb-1 block text-xs font-medium text-stone-700"
                >
                  Liczba miejsc (os.)
                </label>
                <input
                  id="room-edit-capacity"
                  type="number"
                  min={1}
                  max={16}
                  value={capacity}
                  onChange={(e) => setCapacity(Math.max(1, Number(e.target.value) || 1))}
                  className="h-10 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>

              <div>
                <label
                  htmlFor="room-edit-price"
                  className="mb-1 block text-xs font-medium text-stone-700"
                >
                  Cena bazowa za noc (zł)
                </label>
                <input
                  id="room-edit-price"
                  type="number"
                  min={1}
                  step={10}
                  value={pricePerNight}
                  onChange={(e) =>
                    setPricePerNight(Math.max(1, Number(e.target.value) || 0))
                  }
                  className="h-10 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>

              <div>
                <label
                  htmlFor="room-edit-area"
                  className="mb-1 block text-xs font-medium text-stone-700"
                >
                  Metraż (m²)
                </label>
                <input
                  id="room-edit-area"
                  type="number"
                  min={1}
                  max={300}
                  value={areaSqm}
                  onChange={(e) => setAreaSqm(Math.max(1, Number(e.target.value) || 1))}
                  className="h-10 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>

              <div>
                <label
                  htmlFor="room-edit-floor"
                  className="mb-1 block text-xs font-medium text-stone-700"
                >
                  Piętro / lokalizacja
                </label>
                <input
                  id="room-edit-floor"
                  type="text"
                  placeholder="np. I piętro"
                  value={floor}
                  onChange={(e) => setFloor(e.target.value)}
                  className="h-10 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {FLOORS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setFloor(preset);
                        setSavedNotice(false);
                      }}
                      className={`rounded border px-2 py-0.5 text-[11px] font-medium transition ${
                        floor === preset
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                          : 'border-stone-200 bg-white text-stone-500 hover:bg-stone-50'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-2">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <label
                    htmlFor="room-edit-short-desc"
                    className="font-medium text-stone-700"
                  >
                    Krótki opis (zajawka na kartę)
                  </label>
                  <span className="text-[11px] text-stone-400 tabular-nums">
                    {shortDescription.length}/160
                  </span>
                </div>
                <input
                  id="room-edit-short-desc"
                  type="text"
                  maxLength={160}
                  placeholder="Jedno zdanie zachęcające gościa na liście pokoi..."
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  className="h-10 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>

              <div className="sm:col-span-2">
                <label
                  htmlFor="room-edit-full-desc"
                  className="mb-1 block text-xs font-medium text-stone-700"
                >
                  Pełny opis na stronę pokoju
                </label>
                <textarea
                  id="room-edit-full-desc"
                  rows={4}
                  placeholder="Szczegółowy opis wnętrza, widoku, układu pomieszczeń i atutów pokoju..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full resize-y rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>
            </div>
          </section>

          {/* Sekcja 2: Układ łóżek */}
          <section className="space-y-3.5 px-4 py-5 sm:px-6">
            <div>
              <h2 className="text-sm font-semibold text-stone-900">Układ łóżek</h2>
              <p className="mt-0.5 text-xs text-stone-500">
                Określ typy i liczbę łóżek dostępnych w pokoju.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ALL_BED_TYPES.map((type) => {
                const count = getBedCount(type);
                const active = count > 0;
                return (
                  <div
                    key={type}
                    className={`flex h-11 items-center justify-between rounded-lg border px-3 transition ${
                      active
                        ? 'border-emerald-700/40 bg-emerald-50/60'
                        : 'border-stone-200 bg-white'
                    }`}
                  >
                    <span
                      className={`text-xs font-medium ${
                        active ? 'text-emerald-950' : 'text-stone-700'
                      }`}
                    >
                      {BED_TYPE_LABELS[type]}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={count === 0}
                        aria-label={`Zmniejsz liczbę: ${BED_TYPE_LABELS[type]}`}
                        onClick={() => adjustBedCount(type, -1)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-stone-200 bg-white text-stone-700 transition hover:bg-stone-100 disabled:opacity-35"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-5 text-center text-xs font-semibold text-stone-900 tabular-nums">
                        {count}
                      </span>
                      <button
                        type="button"
                        disabled={count >= 8}
                        aria-label={`Zwiększ liczbę: ${BED_TYPE_LABELS[type]}`}
                        onClick={() => adjustBedCount(type, 1)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-stone-200 bg-white text-stone-700 transition hover:bg-stone-100 disabled:opacity-35"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Sekcja 3: Udogodnienia i wyposażenie */}
          <section className="space-y-3.5 px-4 py-5 sm:px-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-stone-900">
                  Udogodnienia i wyposażenie
                </h2>
                <p className="mt-0.5 text-xs text-stone-500">
                  Zaznacz z listy lub dodaj własne — własne udogodnienia będą dostępne także w pozostałych pokojach.
                </p>
              </div>
              <span className="text-xs font-medium text-stone-500 tabular-nums">
                {amenities.length} / {BUILT_IN_AMENITIES.length + customAmenities.length}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {BUILT_IN_AMENITIES.map((key) => {
                const selected = amenities.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleAmenity(key)}
                    className={`flex h-9 items-center justify-between gap-2 rounded-lg border px-3 text-left text-xs font-medium transition ${
                      selected
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                        : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50 hover:text-stone-900'
                    }`}
                  >
                    <span className="truncate">{ROOM_AMENITY_LABELS[key]}</span>
                    {selected && (
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                    )}
                  </button>
                );
              })}

              {customAmenities.map((item) => {
                const selected = amenities.includes(item.id);
                return (
                  <div
                    key={item.id}
                    className={`flex h-9 items-center rounded-lg border transition ${
                      selected
                        ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                        : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50 hover:text-stone-900'
                    }`}
                  >
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleAmenity(item.id)}
                      className="flex h-full min-w-0 flex-1 items-center justify-between gap-1.5 pl-3 pr-1.5 text-left text-xs font-medium"
                    >
                      <span className="truncate">{item.label}</span>
                      {selected && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                      )}
                    </button>
                    <button
                      type="button"
                      aria-label={`Usuń własne udogodnienie: ${item.label}`}
                      title="Usuń z listy własnych udogodnień"
                      onClick={() => handleRemoveCustomAmenity(item.id)}
                      className="mr-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-stone-400 transition hover:bg-stone-200/70 hover:text-red-700"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Dodawanie własnego udogodnienia */}
            <div className="flex gap-2 pt-1">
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
                placeholder="Dodaj własne (np. Jacuzzi, Kominek, Leżaki plażowe...)"
                aria-label="Nowe własne udogodnienie"
                className="h-9 flex-1 rounded-lg border border-stone-300 px-3 text-xs text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
              />
              <button
                type="button"
                disabled={!newAmenityInput.trim()}
                onClick={handleAddCustomAmenity}
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-3 text-xs font-medium text-stone-700 transition hover:border-emerald-700/40 hover:bg-emerald-50 hover:text-emerald-800 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                Dodaj
              </button>
            </div>
          </section>

          {/* Sekcja 3: Galeria zdjęć */}
          <section className="space-y-4 px-4 py-5 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-stone-900">
                  Galeria zdjęć ({photos.length})
                </h2>
                <p className="mt-0.5 text-xs text-stone-500">
                  Dodaj zdjęcia z dysku lub przez adres URL. Zdjęcie oznaczone jako „Okładka” wyświetla się jako główne.
                </p>
              </div>

              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingPhotos}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 transition hover:border-emerald-700/40 hover:bg-emerald-50 hover:text-emerald-800 disabled:opacity-50"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploadingPhotos ? 'Przetwarzanie...' : 'Dodaj z dysku'}</span>
                </button>
              </div>
            </div>

            {/* Dodawanie zdjęcia po URL */}
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Link2
                  className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-stone-400"
                  aria-hidden="true"
                />
                <input
                  type="url"
                  value={photoUrlInput}
                  onChange={(e) => setPhotoUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddPhotoUrl();
                    }
                  }}
                  placeholder="Wklej link do zdjęcia (https://...)"
                  className="h-9 w-full rounded-lg border border-stone-300 pr-3 pl-8 text-xs text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>
              <button
                type="button"
                onClick={handleAddPhotoUrl}
                disabled={!photoUrlInput.trim()}
                className="h-9 shrink-0 rounded-lg border border-stone-200 bg-stone-50 px-3 text-xs font-medium text-stone-700 transition hover:bg-stone-100 disabled:opacity-40"
              >
                Dodaj URL
              </button>
            </div>

            {photoError && (
              <p className="text-xs font-medium text-red-700">{photoError}</p>
            )}

            {photos.length === 0 ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-stone-300 bg-stone-50/50 px-4 py-8 text-center transition hover:border-emerald-700/50 hover:bg-emerald-50/30"
              >
                <ImageIcon className="h-6 w-6 text-stone-400" />
                <span className="mt-2 text-xs font-medium text-stone-700">
                  Kliknij, aby wgrać zdjęcia pokoju
                </span>
                <span className="mt-0.5 text-[11px] text-stone-400">
                  JPG, PNG lub WebP — zdjęcia są automatycznie optymalizowane
                </span>
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {photos.map((photo, idx) => (
                  <div
                    key={photo.id}
                    className={`group relative overflow-hidden rounded-lg border ${
                      photo.isCover
                        ? 'border-emerald-600 ring-2 ring-emerald-600/20'
                        : 'border-stone-200'
                    }`}
                  >
                    <img
                      src={photo.url}
                      alt={`Zdjęcie ${idx + 1} — ${name || 'pokój'}`}
                      className="aspect-[4/3] w-full object-cover"
                    />

                    {/* Górny pasek miniatury */}
                    <div className="absolute inset-x-1.5 top-1.5 flex items-center justify-between gap-1">
                      {photo.isCover ? (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-700 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                          <Star className="h-2.5 w-2.5 fill-current" />
                          Okładka
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSetCover(photo.id)}
                          className="rounded bg-stone-900/75 px-1.5 py-0.5 text-[10px] font-medium text-white opacity-0 transition group-hover:opacity-100 hover:bg-stone-900"
                        >
                          Ustaw okładkę
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleRemovePhoto(photo.id)}
                        aria-label="Usuń zdjęcie"
                        className="inline-flex h-6 w-6 items-center justify-center rounded bg-stone-900/75 text-white opacity-0 transition group-hover:opacity-100 hover:bg-red-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Dolny pasek zmiany kolejności */}
                    {photos.length > 1 && (
                      <div className="absolute right-1.5 bottom-1.5 flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMovePhoto(idx, -1)}
                          aria-label="Przesuń zdjęcie w lewo"
                          className="inline-flex h-6 w-6 items-center justify-center rounded bg-stone-900/75 text-white hover:bg-stone-900 disabled:opacity-30"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === photos.length - 1}
                          onClick={() => handleMovePhoto(idx, 1)}
                          aria-label="Przesuń zdjęcie w prawo"
                          className="inline-flex h-6 w-6 items-center justify-center rounded bg-stone-900/75 text-white hover:bg-stone-900 disabled:opacity-30"
                        >
                          <ChevronRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Sekcja 4: Zapis i usuwanie */}
          <section className="flex flex-wrap items-center justify-between gap-3 bg-stone-50/60 px-4 py-4 sm:px-6">
            <div>
              {isEdit && room && !confirmDelete && (
                <button
                  type="button"
                  disabled={hasReservationsForRoom}
                  title={
                    hasReservationsForRoom
                      ? 'Nie można usunąć pokoju, który ma przypisane rezerwacje'
                      : 'Usuń pokój'
                  }
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:text-stone-400 disabled:hover:bg-transparent"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Usuń pokój
                </button>
              )}

              {isEdit && room && confirmDelete && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onDelete(room.id)}
                    className="h-9 rounded-lg bg-red-600 px-3 text-xs font-medium text-white transition hover:bg-red-700"
                  >
                    Potwierdź usunięcie
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="h-9 rounded-lg px-2.5 text-xs font-medium text-stone-600 hover:bg-stone-200/70"
                  >
                    Anuluj
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-3">
              {savedNotice && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                  <Check className="h-3.5 w-3.5" />
                  Zapisano zmiany
                </span>
              )}
              <button
                type="button"
                onClick={onCancel}
                className="h-9 rounded-lg border border-stone-200 bg-white px-4 text-xs font-medium text-stone-700 transition hover:bg-stone-50"
              >
                Anuluj
              </button>
              <button
                type="submit"
                className="h-9 rounded-lg bg-emerald-700 px-4 text-xs font-medium text-white transition hover:bg-emerald-800"
              >
                {isEdit ? 'Zapisz zmiany' : 'Utwórz pokój'}
              </button>
            </div>
          </section>
        </form>

        {/* Prawa kolumna (sticky): Podgląd karty pokoju w systemie rezerwacji */}
        <aside className="bg-stone-50/50 px-4 py-5 sm:px-6">
          <div className="xl:sticky xl:top-5">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                Podgląd karty dla gościa
              </span>
              <span className="text-[11px] text-stone-400">Rezerwacja online</span>
            </div>

            <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xs">
              {/* Zdjęcie główne */}
              <div className="relative aspect-[16/10] w-full bg-stone-100">
                {coverPhoto ? (
                  <img
                    src={coverPhoto.url}
                    alt={name || 'Podgląd pokoju'}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center text-stone-400">
                    <ImageIcon className="h-7 w-7" />
                    <span className="mt-1.5 text-xs">Brak zdjęcia głównego</span>
                  </div>
                )}

                <span className="absolute top-2.5 left-2.5 rounded-md bg-white/95 px-2 py-0.5 text-[11px] font-medium text-stone-800 shadow-2xs">
                  {category}
                </span>
                {photos.length > 1 && (
                  <span className="absolute right-2.5 bottom-2.5 rounded-md bg-stone-900/75 px-2 py-0.5 text-[10px] font-medium text-white tabular-nums">
                    {photos.length} zdjęć
                  </span>
                )}
              </div>

              {/* Treść karty */}
              <div className="space-y-3 p-4">
                <div>
                  <h3 className="text-base font-semibold text-stone-900">
                    {name.trim() || 'Nazwa pokoju'}
                  </h3>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5 text-stone-400" />
                      maks. {capacity} os.
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Maximize2 className="h-3 w-3 text-stone-400" />
                      {areaSqm} m²
                    </span>
                    <span>{floor.trim() || 'Parter'}</span>
                  </div>
                  {beds.length > 0 && (
                    <div className="mt-1.5 flex items-center gap-1.5 text-xs text-stone-600">
                      <BedDouble className="h-3.5 w-3.5 shrink-0 text-stone-400" />
                      <span className="truncate">
                        {ALL_BED_TYPES.filter((t) => getBedCount(t) > 0)
                          .map((t) => `${getBedCount(t)}× ${BED_TYPE_LABELS[t]}`)
                          .join(' · ')}
                      </span>
                    </div>
                  )}
                </div>

                {shortDescription.trim() ? (
                  <p className="text-xs leading-relaxed text-stone-600">
                    {shortDescription.trim()}
                  </p>
                ) : (
                  <p className="text-xs italic text-stone-400">
                    Dodaj krótki opis pokoju, aby wyświetlił się gościowi na karcie...
                  </p>
                )}

                {amenities.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {amenities.slice(0, 5).map((key) => (
                      <span
                        key={key}
                        className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] text-stone-700"
                      >
                        {getAmenityLabel(key, customAmenities)}
                      </span>
                    ))}
                    {amenities.length > 5 && (
                      <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-500 tabular-nums">
                        +{amenities.length - 5}
                      </span>
                    )}
                  </div>
                )}

                <div className="flex items-end justify-between border-t border-stone-100 pt-3">
                  <div>
                    <div className="text-[11px] text-stone-400">Cena od</div>
                    <div className="text-base font-semibold text-stone-900 tabular-nums">
                      {formatCurrencyPl(pricePerNight)}{' '}
                      <span className="text-xs font-normal text-stone-500">/ noc</span>
                    </div>
                  </div>
                  <span className="inline-flex h-8 items-center rounded-lg bg-emerald-700 px-3 text-xs font-medium text-white">
                    Sprawdź dostępność
                  </span>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
