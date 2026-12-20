import { useCallback, useEffect, useState } from 'react';
import { revalidatePublicLegalPages } from '@/app/(admin)/admin/actions';
import {
  DEFAULT_LEGAL_PAGES,
  LEGAL_PAGE_SLUGS,
  sanitizeLegalHtml,
  type LegalPageData,
  type LegalPageSlug,
} from '@/lib/legal-pages-defaults';
import { createClient } from '@/lib/supabase/client';

interface LegalPageRow {
  slug: string;
  title: string;
  content_html: string;
  updated_at: string;
}

export function useLegalPagesStore() {
  const [pages, setPages] = useState<Record<LegalPageSlug, LegalPageData>>(DEFAULT_LEGAL_PAGES);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const supabase = createClient();
      const { data, error: fetchError } = await supabase
        .from('legal_pages')
        .select('slug, title, content_html, updated_at');

      if (fetchError) throw fetchError;

      const next: Record<LegalPageSlug, LegalPageData> = { ...DEFAULT_LEGAL_PAGES };
      for (const row of (data ?? []) as LegalPageRow[]) {
        if (LEGAL_PAGE_SLUGS.includes(row.slug as LegalPageSlug)) {
          const slug = row.slug as LegalPageSlug;
          next[slug] = {
            slug,
            title: row.title || DEFAULT_LEGAL_PAGES[slug].title,
            contentHtml: row.content_html || DEFAULT_LEGAL_PAGES[slug].contentHtml,
            updatedAt: row.updated_at || DEFAULT_LEGAL_PAGES[slug].updatedAt,
          };
        }
      }

      setPages(next);
      setError(null);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Nie udało się pobrać stron prawnych z Supabase.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const saveLegalPage = useCallback(
    async (slug: LegalPageSlug, input: { title: string; contentHtml: string }) => {
      const cleanTitle = input.title.trim() || DEFAULT_LEGAL_PAGES[slug].title;
      const cleanHtml = sanitizeLegalHtml(input.contentHtml).trim();
      const updatedAt = new Date().toISOString();

      const supabase = createClient();
      const { error: upsertError } = await supabase.from('legal_pages').upsert(
        {
          slug,
          title: cleanTitle,
          content_html: cleanHtml,
          updated_at: updatedAt,
        },
        { onConflict: 'slug' },
      );

      if (upsertError) {
        throw new Error(upsertError.message);
      }

      setPages((prev) => ({
        ...prev,
        [slug]: {
          slug,
          title: cleanTitle,
          contentHtml: cleanHtml,
          updatedAt,
        },
      }));

      try {
        await revalidatePublicLegalPages();
      } catch {
        // Błąd rewalidacji cache nie powinien blokować zapisu
      }
    },
    [],
  );

  return {
    pages,
    loading,
    error,
    saveLegalPage,
    refresh,
  };
}
