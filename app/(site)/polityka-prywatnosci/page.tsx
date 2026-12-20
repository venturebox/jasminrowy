import type { Metadata } from 'next'
import LegalPageView from '@/components/legal-page-view'
import { LEGAL_PAGE_META } from '@/lib/legal-pages-defaults'
import { getLegalPageBySlug } from '@/lib/legal-pages-server'

export const metadata: Metadata = {
  title: `${LEGAL_PAGE_META['polityka-prywatnosci'].label} | Apartamenty Jaśmin Rowy`,
  description: LEGAL_PAGE_META['polityka-prywatnosci'].description,
}

export default async function PolitykaPrywatnosciPage() {
  const page = await getLegalPageBySlug('polityka-prywatnosci')
  return <LegalPageView page={page} />
}
