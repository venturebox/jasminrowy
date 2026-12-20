import {
  DEFAULT_LEGAL_PAGES,
  sanitizeLegalHtml,
  type LegalPageData,
  type LegalPageSlug,
} from '@/lib/legal-pages-defaults'
import { createClient } from '@/lib/supabase/server'

interface LegalPageRow {
  slug: string
  title: string
  content_html: string
  updated_at: string
}

export async function getLegalPageBySlug(slug: LegalPageSlug): Promise<LegalPageData> {
  const fallback = DEFAULT_LEGAL_PAGES[slug]

  try {
    const supabase = await createClient()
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
}
