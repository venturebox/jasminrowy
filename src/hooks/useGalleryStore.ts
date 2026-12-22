import { useCallback, useEffect, useState } from 'react';
import { revalidatePublicGallery } from '@/app/(admin)/admin/actions';
import { createClient } from '@/lib/supabase/client';
import {
  FALLBACK_ALBUM_ID,
  type GalleryImage,
  type GalleryImageInput,
} from '../types/gallery';
import { moveImageWithin, reorderImageTo } from '../utils/galleryLogic';
import { compressImageFileToBlob } from '../utils/imageUpload';

const fileTitle = (name: string) => name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');

interface GalleryImageRow {
  id: string;
  url: string;
  storage_path: string | null;
  title: string;
  alt: string;
  album_id: string;
  is_featured: boolean;
  sort_order: number;
  created_at: string;
}

function mapImageRow(row: GalleryImageRow): GalleryImage {
  return {
    id: row.id,
    url: row.url,
    storagePath: row.storage_path,
    title: row.title,
    alt: row.alt,
    albumId: row.album_id,
    isFeatured: row.is_featured,
    createdAt: row.created_at,
  };
}

export function useGalleryStore(enabled = true) {
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [hasLoaded, setHasLoaded] = useState(false);

  const refreshFromSupabase = useCallback(async () => {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('gallery_images')
        .select('id, url, storage_path, title, alt, album_id, is_featured, sort_order, created_at')
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: false });

      if (error) throw error;

      setImages((data ?? []).map(mapImageRow));
      setStorageError(null);
      setHasLoaded(true);
    } catch (e) {
      setStorageError(
        e instanceof Error ? e.message : 'Nie udało się wczytać galerii z Supabase.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled || hasLoaded) return;
    setLoading(true);
    void refreshFromSupabase();
  }, [enabled, hasLoaded, refreshFromSupabase]);

  const revalidateSite = useCallback(async () => {
    try {
      await revalidatePublicGallery();
    } catch {
      // Ignorujemy błąd rewalidacji (np. w środowisku testowym)
    }
  }, []);

  const addImages = useCallback(
    async (inputs: GalleryImageInput[]) => {
      if (inputs.length === 0) return;
      try {
        const supabase = createClient();
        const minOrder = images.length > 0 ? -inputs.length : 0;
        const rowsToInsert = inputs.map((input, idx) => ({
          url: input.url,
          storage_path: input.storagePath ?? null,
          title: input.title,
          alt: input.alt,
          album_id: input.albumId ?? FALLBACK_ALBUM_ID,
          is_featured: false,
          sort_order: minOrder + idx,
        }));

        const { data, error } = await supabase
          .from('gallery_images')
          .insert(rowsToInsert)
          .select('id, url, storage_path, title, alt, album_id, is_featured, sort_order, created_at');

        if (error) throw error;
        const inserted = (data ?? []).map(mapImageRow);
        setImages((prev) => [...inserted, ...prev]);
        setStorageError(null);
        await revalidateSite();
      } catch (e) {
        setStorageError(
          e instanceof Error ? e.message : 'Nie udało się zapisać zdjęć w Supabase.',
        );
        throw e;
      }
    },
    [images.length, revalidateSite],
  );

  const uploadFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      const supabase = createClient();
      const uploadedInputs: GalleryImageInput[] = await Promise.all(
        files.map(async (file) => {
          const blob = await compressImageFileToBlob(file, 1800, 0.85);
          const path = `${FALLBACK_ALBUM_ID}/${crypto.randomUUID()}.jpg`;

          const { error: uploadError } = await supabase.storage
            .from('gallery')
            .upload(path, blob, {
              contentType: 'image/jpeg',
              upsert: false,
            });

          if (uploadError) {
            throw new Error(`Błąd wysyłania pliku ${file.name}: ${uploadError.message}`);
          }

          const {
            data: { publicUrl },
          } = supabase.storage.from('gallery').getPublicUrl(path);

          const title = fileTitle(file.name);
          return {
            url: publicUrl,
            storagePath: path,
            title,
            alt: title,
            albumId: FALLBACK_ALBUM_ID,
          };
        }),
      );

      await addImages(uploadedInputs);
    },
    [addImages],
  );

  const updateImage = useCallback(
    async (id: string, patch: Partial<Omit<GalleryImage, 'id' | 'createdAt'>>) => {
      setImages((prev) => prev.map((img) => (img.id === id ? { ...img, ...patch } : img)));
      try {
        const supabase = createClient();
        const dbPatch: Record<string, unknown> = {};
        if (patch.title !== undefined) dbPatch.title = patch.title;
        if (patch.alt !== undefined) dbPatch.alt = patch.alt;
        if (patch.albumId !== undefined) dbPatch.album_id = patch.albumId;
        if (patch.isFeatured !== undefined) dbPatch.is_featured = patch.isFeatured;
        if (patch.url !== undefined) dbPatch.url = patch.url;
        if (patch.storagePath !== undefined) dbPatch.storage_path = patch.storagePath;

        const { error } = await supabase.from('gallery_images').update(dbPatch).eq('id', id);
        if (error) throw error;
        setStorageError(null);
        await revalidateSite();
      } catch (e) {
        setStorageError(
          e instanceof Error ? e.message : 'Nie udało się zaktualizować zdjęcia.',
        );
        void refreshFromSupabase();
      }
    },
    [refreshFromSupabase, revalidateSite],
  );

  const deleteImage = useCallback(
    async (id: string) => {
      const target = images.find((img) => img.id === id);
      setImages((prev) => prev.filter((img) => img.id !== id));
      try {
        const supabase = createClient();
        const { error } = await supabase.from('gallery_images').delete().eq('id', id);
        if (error) throw error;

        if (target?.storagePath) {
          await supabase.storage.from('gallery').remove([target.storagePath]);
        }

        setStorageError(null);
        await revalidateSite();
      } catch (e) {
        setStorageError(
          e instanceof Error ? e.message : 'Nie udało się usunąć zdjęcia.',
        );
        void refreshFromSupabase();
      }
    },
    [images, refreshFromSupabase, revalidateSite],
  );

  const persistOrder = useCallback(
    async (nextImages: GalleryImage[]) => {
      try {
        const supabase = createClient();
        const { error } = await supabase.from('gallery_images').upsert(
          nextImages.map((img, idx) => ({
            id: img.id,
            url: img.url,
            storage_path: img.storagePath,
            title: img.title,
            alt: img.alt,
            album_id: img.albumId,
            is_featured: img.isFeatured,
            sort_order: idx,
          })),
          { onConflict: 'id' },
        );
        if (error) throw error;
        setStorageError(null);
        await revalidateSite();
      } catch (e) {
        setStorageError(
          e instanceof Error ? e.message : 'Nie udało się zapisać kolejności zdjęć.',
        );
        void refreshFromSupabase();
      }
    },
    [refreshFromSupabase, revalidateSite],
  );

  const moveImage = useCallback(
    async (id: string, delta: -1 | 1, visibleIds: string[]) => {
      const nextImages = moveImageWithin(images, id, delta, visibleIds);
      if (nextImages === images) return;
      setImages(nextImages);
      await persistOrder(nextImages);
    },
    [images, persistOrder],
  );

  const reorderImage = useCallback(
    async (draggedId: string, targetId: string) => {
      const nextImages = reorderImageTo(images, draggedId, targetId);
      if (nextImages === images) return;
      setImages(nextImages);
      await persistOrder(nextImages);
    },
    [images, persistOrder],
  );

  return {
    images,
    loading,
    storageError,
    uploadFiles,
    addImages,
    updateImage,
    deleteImage,
    moveImage,
    reorderImage,
  };
}
