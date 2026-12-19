export interface GalleryAlbum {
  id: string;
  name: string;
}

export interface GalleryImage {
  id: string;
  /** data URL (po wgraniu z dysku) lub adres http(s) / ścieżka względna */
  url: string;
  title: string;
  alt: string;
  albumId: string;
  isFeatured: boolean;
  createdAt: string;
}

export type GalleryImageInput = Pick<GalleryImage, 'url' | 'title' | 'alt' | 'albumId'>;

export const FALLBACK_ALBUM_ID = 'album-other';

export const DEFAULT_ALBUMS: GalleryAlbum[] = [
  { id: 'album-interiors', name: 'Wnętrza' },
  { id: 'album-garden', name: 'Ogród' },
  { id: 'album-beach', name: 'Plaża i okolica' },
  { id: FALLBACK_ALBUM_ID, name: 'Inne' },
];
