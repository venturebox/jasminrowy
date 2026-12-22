import { unstable_cache } from 'next/cache'
import {
  DEFAULT_LEGAL_PAGES,
  sanitizeLegalHtml,
  type LegalPageData,
  type LegalPageSlug,
} from '@/lib/legal-pages-defaults'
import { createPublicClient } from '@/lib/supabase/public'

interface LegalPageRow {
  slug: string
  title: string
  content_html: string
  updated_at: string
}

const fetchLegalPageBySlug = unstable_cache(
  async (slug: LegalPageSlug): Promise<LegalPageData> => {
    const fallback = DEFAULT_LEGAL_PAGES[slug]

    try {
      const supabase = createPublicClient()
      const { data, error } = await supabase
        .from('legal_pages')
        .select('slug, title, content_html, updated_at')
        .eq('slug', slug)
        .maybeSingle()

      if (error || !data) {
        return fallback
      }

      const row = data as LegalPageRow
      const cleanHtml = sanitizeLegalHtml(row.content_html || '').trim()

      return {
        slug,
        title: row.title?.trim() || fallback.title,
        contentHtml: cleanHtml || fallback.contentHtml,
        updatedAt: row.updated_at || fallback.updatedAt,
      }
    } catch {
      return fallback
    }
  },
  ['public-legal-page'],
  { tags: ['public-legal'], revalidate: 300 },
)

export async function getLegalPageBySlug(slug: LegalPageSlug): Promise<LegalPageData> {
  return fetchLegalPageBySlug(slug)
}
