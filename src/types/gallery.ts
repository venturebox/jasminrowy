export interface GalleryAlbum {
  id: string;
  name: string;
}

export interface GalleryImage {
  id: string;
  /** Publiczny URL ze Supabase Storage, adres http(s) lub ścieżka względna */
  url: string;
  /** Ścieżka obiektu w buckecie `gallery` (null dla URL zewnętrznych i zasobów z /public) */
  storagePath?: string | null;
  title: string;
  alt: string;
  albumId: string;
  isFeatured: boolean;
  createdAt: string;
}

export type GalleryImageInput = Pick<GalleryImage, 'url' | 'title' | 'alt'> & {
  albumId?: string;
  storagePath?: string | null;
};

export const FALLBACK_ALBUM_ID = 'album-other';

export const DEFAULT_ALBUMS: GalleryAlbum[] = [
  { id: 'album-interiors', name: 'Wnętrza' },
  { id: 'album-garden', name: 'Ogród' },
  { id: 'album-beach', name: 'Plaża i okolica' },
  { id: FALLBACK_ALBUM_ID, name: 'Inne' },
];
