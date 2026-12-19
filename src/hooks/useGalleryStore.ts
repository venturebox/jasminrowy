import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_ALBUMS,
  FALLBACK_ALBUM_ID,
  type GalleryAlbum,
  type GalleryImage,
  type GalleryImageInput,
} from '../types/gallery';
import { moveImageWithin, removeAlbum } from '../utils/galleryLogic';

const IMAGES_KEY = 'jasminowy_gallery_images_v1';
const ALBUMS_KEY = 'jasminowy_gallery_albums_v1';

const nowIso = () => new Date().toISOString();
const newId = (prefix: string) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

const SEED_IMAGES: GalleryImage[] = [
  ['gallery-bedroom.png', 'Sypialnia', 'Jasna sypialnia z dwoma łóżkami', 'album-interiors', true],
  ['gallery-kitchen.png', 'Aneks kuchenny', 'Wyposażony aneks kuchenny', 'album-interiors', false],
  ['gallery-beach.png', 'Plaża w Rowach', 'Szeroka piaszczysta plaża', 'album-beach', true],
  ['gallery-gardno.png', 'Jezioro Gardno', 'Widok na jezioro Gardno', 'album-beach', false],
  ['rowy-coast.png', 'Wybrzeże', 'Spokojne wybrzeże Bałtyku', 'album-beach', false],
].map(([file, title, alt, albumId, isFeatured], i) => ({
  id: `seed-${i}`,
  url: `/${file}`,
  title: title as string,
  alt: alt as string,
  albumId: albumId as string,
  isFeatured: isFeatured as boolean,
  createdAt: nowIso(),
}));

function load<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as T;
    return Array.isArray(fallback) && !Array.isArray(parsed) ? fallback : parsed;
  } catch {
    return fallback;
  }
}

export function useGalleryStore() {
  const [images, setImages] = useState<GalleryImage[]>(() => load(IMAGES_KEY, SEED_IMAGES));
  const [albums, setAlbums] = useState<GalleryAlbum[]>(() => load(ALBUMS_KEY, DEFAULT_ALBUMS));
  const [storageError, setStorageError] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(IMAGES_KEY, JSON.stringify(images));
      window.localStorage.setItem(ALBUMS_KEY, JSON.stringify(albums));
      setStorageError(null);
    } catch {
      setStorageError(
        'Brak miejsca w pamięci przeglądarki. Usuń część zdjęć lub użyj linków URL.',
      );
    }
  }, [images, albums]);

  const addImages = useCallback((inputs: GalleryImageInput[]) => {
    setImages((prev) => [
      ...inputs.map<GalleryImage>((input) => ({
        ...input,
        id: newId('img'),
        isFeatured: false,
        createdAt: nowIso(),
      })),
      ...prev,
    ]);
  }, []);

  const updateImage = useCallback(
    (id: string, patch: Partial<Omit<GalleryImage, 'id' | 'createdAt'>>) => {
      setImages((prev) => prev.map((img) => (img.id === id ? { ...img, ...patch } : img)));
    },
    [],
  );

  const deleteImage = useCallback((id: string) => {
    setImages((prev) => prev.filter((img) => img.id !== id));
  }, []);

  const moveImage = useCallback((id: string, delta: -1 | 1, visibleIds: string[]) => {
    setImages((prev) => moveImageWithin(prev, id, delta, visibleIds));
  }, []);

  const addAlbum = useCallback((name: string): GalleryAlbum | null => {
    const trimmed = name.trim();
    if (!trimmed) return null;
    const album = { id: newId('album'), name: trimmed };
    setAlbums((prev) => [...prev.filter((a) => a.id !== FALLBACK_ALBUM_ID), album, ...prev.filter((a) => a.id === FALLBACK_ALBUM_ID)]);
    return album;
  }, []);

  const renameAlbum = useCallback((id: string, name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setAlbums((prev) => prev.map((a) => (a.id === id ? { ...a, name: trimmed } : a)));
  }, []);

  const deleteAlbum = useCallback(
    (id: string) => {
      const result = removeAlbum(albums, images, id);
      setAlbums(result.albums);
      setImages(result.images);
    },
    [albums, images],
  );

  return {
    images,
    albums,
    storageError,
    addImages,
    updateImage,
    deleteImage,
    moveImage,
    addAlbum,
    renameAlbum,
    deleteAlbum,
  };
}
