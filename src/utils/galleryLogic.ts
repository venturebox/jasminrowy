import {
  FALLBACK_ALBUM_ID,
  type GalleryAlbum,
  type GalleryImage,
} from '../types/gallery';

/** Przesuwa element o `delta` pozycji w obrębie całej listy (zwraca nową tablicę). */
export function moveItem<T>(items: T[], index: number, delta: number): T[] {
  const target = index + delta;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) {
    return items;
  }
  const next = [...items];
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved);
  return next;
}

/** Przesuwa zdjęcie o jedną pozycję względem zdjęć widocznych (np. w filtrze albumu). */
export function moveImageWithin(
  images: GalleryImage[],
  imageId: string,
  delta: -1 | 1,
  visibleIds: string[],
): GalleryImage[] {
  const visiblePos = visibleIds.indexOf(imageId);
  const neighborId = visibleIds[visiblePos + delta];
  if (visiblePos === -1 || neighborId === undefined) return images;
  const from = images.findIndex((img) => img.id === imageId);
  const to = images.findIndex((img) => img.id === neighborId);
  if (from === -1 || to === -1) return images;
  return moveItem(images, from, to - from);
}

/** Przenosi przeciągnięte zdjęcie bezpośrednio na pozycję zdjęcia docelowego. */
export function reorderImageTo(
  images: GalleryImage[],
  draggedId: string,
  targetId: string,
): GalleryImage[] {
  if (draggedId === targetId) return images;
  const from = images.findIndex((img) => img.id === draggedId);
  const to = images.findIndex((img) => img.id === targetId);
  if (from === -1 || to === -1) return images;
  return moveItem(images, from, to - from);
}

/** Usuwa album; jego zdjęcia trafiają do albumu „Inne”. Albumu „Inne” nie można usunąć. */
export function removeAlbum(
  albums: GalleryAlbum[],
  images: GalleryImage[],
  albumId: string,
): { albums: GalleryAlbum[]; images: GalleryImage[] } {
  if (albumId === FALLBACK_ALBUM_ID) return { albums, images };
  return {
    albums: albums.filter((a) => a.id !== albumId),
    images: images.map((img) =>
      img.albumId === albumId ? { ...img, albumId: FALLBACK_ALBUM_ID } : img,
    ),
  };
}

export function isValidImageUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  try {
    const url = new URL(trimmed);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}
