import type { Metadata } from 'next'
import LegalPageView from '@/components/legal-page-view'
import { LEGAL_PAGE_META } from '@/lib/legal-pages-defaults'
import { getLegalPageBySlug } from '@/lib/legal-pages-server'

export const metadata: Metadata = {
  title: `${LEGAL_PAGE_META.regulamin.label} | Apartamenty Jaśmin Rowy`,
  description: LEGAL_PAGE_META.regulamin.description,
}

export default async function RegulaminPage() {
  const page = await getLegalPageBySlug('regulamin')
  return <LegalPageView page={page} />
}
