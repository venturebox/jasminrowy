import {
  ArrowLeft,
  ArrowRight,
  Check,
  GripVertical,
  Image as ImageIcon,
  Link2,
  Loader2,
  Pencil,
  Plus,
  Star,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FALLBACK_ALBUM_ID,
  type GalleryAlbum,
  type GalleryImage,
  type GalleryImageInput,
} from '../types/gallery';
import { isValidImageUrl } from '../utils/galleryLogic';

interface GalleryViewProps {
  images: GalleryImage[];
  albums: GalleryAlbum[];
  loading?: boolean;
  storageError: string | null;
  /** Zwiększenie wartości otwiera systemowy wybór plików (przycisk z paska nawigacji). */
  uploadNonce: number;
  onUploadFiles: (files: File[], albumId: string) => Promise<void>;
  onAddImages: (inputs: GalleryImageInput[]) => Promise<void> | void;
  onUpdateImage: (
    id: string,
    patch: Partial<Omit<GalleryImage, 'id' | 'createdAt'>>,
  ) => void;
  onDeleteImage: (id: string) => void;
  onMoveImage: (id: string, delta: -1 | 1, visibleIds: string[]) => void;
  onReorderImage: (draggedId: string, targetId: string) => void;
  onAddAlbum: (name: string) => Promise<GalleryAlbum | null> | GalleryAlbum | null;
  onRenameAlbum: (id: string, name: string) => void;
  onDeleteAlbum: (id: string) => void;
}

export function GalleryView({
  images,
  albums,
  loading = false,
  storageError,
  uploadNonce,
  onUploadFiles,
  onAddImages,
  onUpdateImage,
  onDeleteImage,
  onMoveImage,
  onReorderImage,
  onAddAlbum,
  onRenameAlbum,
  onDeleteAlbum,
}: GalleryViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeAlbum, setActiveAlbum] = useState<string>('all');
  const [targetAlbum, setTargetAlbum] = useState<string>(FALLBACK_ALBUM_ID);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newAlbumName, setNewAlbumName] = useState('');
  const [addingAlbum, setAddingAlbum] = useState(false);
  const [renamingAlbum, setRenamingAlbum] = useState(false);
  const [albumNameDraft, setAlbumNameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  useEffect(() => {
    if (uploadNonce > 0) fileInputRef.current?.click();
  }, [uploadNonce]);

  // Domyślny album docelowy podąża za aktywnym filtrem
  useEffect(() => {
    if (activeAlbum !== 'all') setTargetAlbum(activeAlbum);
  }, [activeAlbum]);

  const albumName = (id: string) => albums.find((a) => a.id === id)?.name ?? 'Inne';

  const visibleImages = useMemo(
    () => (activeAlbum === 'all' ? images : images.filter((i) => i.albumId === activeAlbum)),
    [images, activeAlbum],
  );
  const visibleIds = useMemo(() => visibleImages.map((i) => i.id), [visibleImages]);
  const selected = images.find((i) => i.id === selectedId) ?? null;
  const currentAlbum = albums.find((a) => a.id === activeAlbum) ?? null;

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) {
      setError('Wybierz pliki graficzne (JPG, PNG, WebP).');
      return;
    }
    setError(null);
    setUploading(true);
    try {
      await onUploadFiles(files, targetAlbum);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Nie udało się dodać zdjęć.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddUrl = async () => {
    if (!isValidImageUrl(urlInput)) {
      setError('Podaj poprawny adres http(s) lub ścieżkę zaczynającą się od „/”.');
      return;
    }
    setError(null);
    const url = urlInput.trim();
    try {
      await onAddImages([{ url, title: 'Nowe zdjęcie', alt: '', albumId: targetAlbum }]);
      setUrlInput('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Nie udało się dodać zdjęcia.');
    }
  };

  const handleCreateAlbum = async () => {
    const created = await onAddAlbum(newAlbumName);
    if (created) {
      setActiveAlbum(created.id);
      setNewAlbumName('');
      setAddingAlbum(false);
    }
  };

  const handleRenameAlbum = () => {
    if (currentAlbum && albumNameDraft.trim()) {
      onRenameAlbum(currentAlbum.id, albumNameDraft);
    }
    setRenamingAlbum(false);
  };

  const chipClass = (active: boolean) =>
    `inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium tabular-nums transition ${
      active
        ? 'border-emerald-700 bg-emerald-700 text-emerald-50'
        : 'border-stone-200 bg-white text-stone-600 hover:border-amber-500 hover:text-stone-900'
    }`;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-stone-50">
      <div className="schedule-scroll min-h-0 flex-1 overflow-y-auto px-4 pt-5 pb-28 sm:px-6 sm:pb-8">
        <div className="mx-auto max-w-6xl space-y-5">
          {/* Nagłówek */}
          <div>
            <p className="text-[11px] font-semibold tracking-[.18em] text-amber-600 uppercase">
              Zdjęcia obiektu
            </p>
            <h2 className="font-brand text-2xl font-bold tracking-tight text-stone-900">
              Galeria
            </h2>
            <p className="mt-1 max-w-xl text-sm text-stone-500">
              Dodawaj zdjęcia wnętrz, ogrodu i okolicy. Uzupełnij podpisy i opisy
              alternatywne, a najlepsze ujęcia oznacz jako wyróżnione.
            </p>
          </div>

          {/* Dropzone */}
          <section
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files.length) void handleFiles(e.dataTransfer.files);
            }}
            className={`rounded-2xl border-2 border-dashed p-5 transition sm:p-7 ${
              isDragging
                ? 'border-amber-500 bg-amber-50'
                : 'border-amber-300 bg-white hover:border-amber-500'
            }`}
          >
            <div className="flex flex-col items-center gap-3 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-full border border-amber-500 bg-emerald-50 text-emerald-700">
                <UploadCloud className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-stone-900">
                  {uploading ? 'Przetwarzanie zdjęć…' : 'Przeciągnij zdjęcia tutaj'}
                </p>
                <p className="text-xs text-stone-500">JPG, PNG lub WebP, wiele plików naraz</p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-xs font-medium text-white transition hover:bg-emerald-800 disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Wybierz z dysku
                </button>
                <label className="flex items-center gap-1.5 text-xs text-stone-600">
                  do albumu:
                  <select
                    value={targetAlbum}
                    onChange={(e) => setTargetAlbum(e.target.value)}
                    className="h-9 rounded-lg border border-stone-200 bg-stone-50 px-2 text-xs text-stone-900 focus:border-emerald-700 focus:outline-none"
                  >
                    {albums.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => e.target.files && void handleFiles(e.target.files)}
              />

              <div className="flex w-full max-w-md items-center gap-2 pt-1">
                <div className="relative flex-1">
                  <Link2 className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleAddUrl()}
                    placeholder="…lub wklej adres zdjęcia (URL)"
                    aria-label="Adres URL zdjęcia"
                    className="h-9 w-full rounded-lg border border-stone-200 bg-stone-50 pr-3 pl-8 text-xs text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddUrl}
                  disabled={!urlInput.trim()}
                  className="h-9 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 transition hover:border-amber-500 disabled:opacity-50"
                >
                  Dodaj
                </button>
              </div>
            </div>
            {(error || storageError) && (
              <p role="alert" className="mt-3 text-center text-xs font-medium text-red-700">
                {error ?? storageError}
              </p>
            )}
          </section>

          {/* Albumy */}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setActiveAlbum('all')} className={chipClass(activeAlbum === 'all')}>
              Wszystkie <span className="opacity-70">{images.length}</span>
            </button>
            {albums.map((album) => (
              <button
                key={album.id}
                type="button"
                onClick={() => setActiveAlbum(album.id)}
                className={chipClass(activeAlbum === album.id)}
              >
                {album.name}
                <span className="opacity-70">
                  {images.filter((i) => i.albumId === album.id).length}
                </span>
              </button>
            ))}

            {addingAlbum ? (
              <span className="inline-flex items-center gap-1">
                <input
                  autoFocus
                  value={newAlbumName}
                  onChange={(e) => setNewAlbumName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreateAlbum();
                    if (e.key === 'Escape') setAddingAlbum(false);
                  }}
                  placeholder="Nazwa albumu"
                  aria-label="Nazwa nowego albumu"
                  className="h-8 w-36 rounded-full border border-stone-300 bg-white px-3 text-xs focus:border-emerald-700 focus:outline-none"
                />
                <button type="button" aria-label="Zapisz album" onClick={handleCreateAlbum} className="grid h-8 w-8 place-items-center rounded-full bg-emerald-700 text-white hover:bg-emerald-800">
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button type="button" aria-label="Anuluj" onClick={() => setAddingAlbum(false)} className="grid h-8 w-8 place-items-center rounded-full text-stone-500 hover:bg-stone-200/60">
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setAddingAlbum(true)}
                className="inline-flex h-8 items-center gap-1 rounded-full border border-dashed border-amber-500 px-3 text-xs font-medium text-amber-700 transition hover:bg-amber-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Nowy album
              </button>
            )}
          </div>

          {/* Zarządzanie bieżącym albumem */}
          {currentAlbum && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
              {renamingAlbum ? (
                <>
                  <input
                    autoFocus
                    value={albumNameDraft}
                    onChange={(e) => setAlbumNameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleRenameAlbum();
                      if (e.key === 'Escape') setRenamingAlbum(false);
                    }}
                    aria-label="Nowa nazwa albumu"
                    className="h-8 w-44 rounded-lg border border-stone-300 bg-white px-2 text-xs focus:border-emerald-700 focus:outline-none"
                  />
                  <button type="button" onClick={handleRenameAlbum} className="h-8 rounded-lg bg-emerald-700 px-3 font-medium text-white hover:bg-emerald-800">
                    Zapisz
                  </button>
                </>
              ) : (
                <>
                  <span>
                    Album: <strong className="font-semibold text-stone-800">{currentAlbum.name}</strong>
                  </span>
                  {currentAlbum.id !== FALLBACK_ALBUM_ID && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setAlbumNameDraft(currentAlbum.name);
                          setRenamingAlbum(true);
                        }}
                        className="inline-flex h-7 items-center gap-1 rounded-lg px-2 font-medium text-stone-600 hover:bg-stone-200/60"
                      >
                        <Pencil className="h-3 w-3" />
                        Zmień nazwę
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteAlbum(currentAlbum.id);
                          setActiveAlbum('all');
                        }}
                        className="inline-flex h-7 items-center gap-1 rounded-lg px-2 font-medium text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3 w-3" />
                        Usuń album
                      </button>
                      <span className="text-stone-400">(zdjęcia trafią do „Inne”)</span>
                    </>
                  )}
                </>
              )}
            </div>
          )}

          {/* Siatka */}
          {loading && images.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-stone-200 bg-white px-6 py-14 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-stone-400" />
              <p className="text-sm font-semibold text-stone-800">Wczytywanie galerii...</p>
            </div>
          ) : visibleImages.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-stone-200 bg-white px-6 py-14 text-center">
              <ImageIcon className="h-7 w-7 text-stone-400" />
              <p className="text-sm font-semibold text-stone-800">Brak zdjęć w tym albumie</p>
              <p className="text-xs text-stone-500">Przeciągnij pliki powyżej, aby je dodać.</p>
            </div>
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {visibleImages.map((image, idx) => {
                const isBeingDragged = draggedId === image.id;
                const isDropTarget = dragOverId === image.id && draggedId !== null && draggedId !== image.id;

                return (
                  <li
                    key={image.id}
                    draggable
                    onDragStart={(e) => {
                      setDraggedId(image.id);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', image.id);
                    }}
                    onDragOver={(e) => {
                      if (!draggedId || draggedId === image.id) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOverId !== image.id) setDragOverId(image.id);
                    }}
                    onDragLeave={() => {
                      if (dragOverId === image.id) setDragOverId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const sourceId = draggedId || e.dataTransfer.getData('text/plain');
                      if (sourceId && sourceId !== image.id) {
                        onReorderImage(sourceId, image.id);
                      }
                      setDraggedId(null);
                      setDragOverId(null);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setDragOverId(null);
                    }}
                    className={`group relative cursor-grab overflow-hidden rounded-xl border bg-white shadow-[0_2px_10px_rgb(11_40_27/6%)] transition active:cursor-grabbing hover:shadow-[0_14px_44px_rgb(11_40_27/15%)] ${
                      isDropTarget
                        ? 'scale-[0.98] border-emerald-700 ring-2 ring-emerald-700/60'
                        : selectedId === image.id
                          ? 'border-amber-500 ring-2 ring-amber-500/40'
                          : 'border-stone-200'
                    } ${isBeingDragged ? 'opacity-45' : 'opacity-100'}`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(image.id)}
                      className="block w-full text-left"
                      aria-label={`Edytuj zdjęcie ${image.title}`}
                    >
                      <div className="aspect-[4/3] overflow-hidden bg-stone-100">
                        <img
                          src={image.url}
                          alt={image.alt || image.title}
                          loading="lazy"
                          draggable={false}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2 px-3 py-2">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-stone-900">
                            {image.title || 'Bez tytułu'}
                          </p>
                          <p className="truncate text-[11px] text-stone-500">
                            {albumName(image.albumId)}
                            {!image.alt && <span className="ml-1 text-amber-700">· brak alt</span>}
                          </p>
                        </div>
                        <span
                          title="Przeciągnij, aby zmienić pozycję"
                          className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-stone-100 px-1.5 py-0.5 text-[11px] font-semibold text-stone-600 tabular-nums"
                        >
                          <GripVertical className="h-3 w-3 text-stone-400" />
                          #{idx + 1}
                        </span>
                      </div>
                    </button>

                    {image.isFeatured && (
                      <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-semibold text-emerald-950">
                        <Star className="h-3 w-3 fill-current" />
                        Wyróżnione
                      </span>
                    )}

                    <div className="absolute top-2 right-2 flex items-center gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                      {confirmDeleteId === image.id ? (
                        <div className="flex items-center gap-1 rounded-full bg-white/95 p-0.5 shadow">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteImage(image.id);
                              setConfirmDeleteId(null);
                              if (selectedId === image.id) setSelectedId(null);
                            }}
                            className="rounded-full bg-red-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-red-700"
                          >
                            Usuń
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeleteId(null);
                            }}
                            aria-label="Anuluj usuwanie"
                            className="grid h-6 w-6 place-items-center rounded-full text-stone-600 hover:bg-stone-100"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            aria-label="Przesuń wcześniej"
                            disabled={idx === 0}
                            onClick={(e) => {
                              e.stopPropagation();
                              onMoveImage(image.id, -1, visibleIds);
                            }}
                            className="grid h-7 w-7 place-items-center rounded-full bg-white/95 text-stone-700 shadow hover:bg-white disabled:opacity-40"
                          >
                            <ArrowLeft className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Przesuń później"
                            disabled={idx === visibleImages.length - 1}
                            onClick={(e) => {
                              e.stopPropagation();
                              onMoveImage(image.id, 1, visibleIds);
                            }}
                            className="grid h-7 w-7 place-items-center rounded-full bg-white/95 text-stone-700 shadow hover:bg-white disabled:opacity-40"
                          >
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Usuń zdjęcie ${image.title}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeleteId(image.id);
                            }}
                            className="grid h-7 w-7 place-items-center rounded-full bg-white/95 text-red-600 shadow hover:bg-red-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Panel edycji */}
      {selected && (
        <>
          <button
            type="button"
            aria-label="Zamknij panel"
            onClick={() => {
              setSelectedId(null);
              setConfirmDeleteId(null);
            }}
            className="absolute inset-0 z-40 bg-emerald-950/40"
          />
          <aside
            role="dialog"
            aria-label="Edycja zdjęcia"
            className="absolute inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-stone-200 bg-stone-50 shadow-[0_14px_44px_rgb(11_40_27/25%)]"
          >
            <div className="flex items-center justify-between border-b border-stone-200 bg-white px-4 py-3">
              <h3 className="font-brand text-base font-bold text-stone-900">Edycja zdjęcia</h3>
              <button
                type="button"
                aria-label="Zamknij"
                onClick={() => {
                  setSelectedId(null);
                  setConfirmDeleteId(null);
                }}
                className="grid h-8 w-8 place-items-center rounded-lg text-stone-500 hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              <div className="overflow-hidden rounded-xl border border-stone-200 bg-stone-100">
                <img src={selected.url} alt={selected.alt || selected.title} className="max-h-64 w-full object-cover" />
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-stone-700">Tytuł</span>
                <input
                  value={selected.title}
                  onChange={(e) => onUpdateImage(selected.id, { title: e.target.value })}
                  className="h-10 w-full rounded-lg border border-stone-200 bg-white px-3 text-sm focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-stone-700">
                  Opis alternatywny (alt)
                </span>
                <textarea
                  rows={3}
                  value={selected.alt}
                  onChange={(e) => onUpdateImage(selected.id, { alt: e.target.value })}
                  placeholder="Np. Jasna sypialnia z dwoma łóżkami i widokiem na ogród"
                  className="w-full resize-none rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
                <span className="text-[11px] text-stone-500">
                  Ważny dla osób niewidzących i dla wyszukiwarek.
                </span>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-stone-700">Album</span>
                <select
                  value={selected.albumId}
                  onChange={(e) => onUpdateImage(selected.id, { albumId: e.target.value })}
                  className="h-10 w-full rounded-lg border border-stone-200 bg-white px-3 text-sm focus:border-emerald-700 focus:outline-none"
                >
                  {albums.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                aria-pressed={selected.isFeatured}
                onClick={() => onUpdateImage(selected.id, { isFeatured: !selected.isFeatured })}
                className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left text-sm transition ${
                  selected.isFeatured
                    ? 'border-amber-500 bg-amber-50 text-amber-900'
                    : 'border-stone-200 bg-white text-stone-700 hover:border-amber-500'
                }`}
              >
                <span className="flex items-center gap-2 font-medium">
                  <Star className={`h-4 w-4 ${selected.isFeatured ? 'fill-amber-500 text-amber-600' : 'text-stone-400'}`} />
                  Zdjęcie wyróżnione
                </span>
                <span className="text-xs">{selected.isFeatured ? 'Tak' : 'Nie'}</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-stone-200 bg-white px-4 py-3">
              {confirmDeleteId === selected.id ? (
                <>
                  <span className="text-xs font-medium text-red-700">Usunąć to zdjęcie?</span>
                  <span className="flex gap-2">
                    <button type="button" onClick={() => setConfirmDeleteId(null)} className="h-9 rounded-lg border border-stone-200 px-3 text-xs font-medium text-stone-700 hover:bg-stone-100">
                      Anuluj
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteImage(selected.id);
                        setSelectedId(null);
                        setConfirmDeleteId(null);
                      }}
                      className="h-9 rounded-lg bg-red-700 px-3 text-xs font-medium text-white hover:bg-red-800"
                    >
                      Usuń
                    </button>
                  </span>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(selected.id)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Usuń
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedId(null)}
                    className="h-9 rounded-lg bg-emerald-700 px-4 text-xs font-medium text-white hover:bg-emerald-800"
                  >
                    Gotowe
                  </button>
                </>
              )}
            </div>
          </aside>
        </>
      )}
    </div>
  );
}
