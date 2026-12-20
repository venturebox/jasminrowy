import { describe, expect, it } from 'vitest'
import {
  DEFAULT_LEGAL_PAGES,
  LEGAL_PAGE_SLUGS,
  sanitizeLegalHtml,
} from '@/lib/legal-pages-defaults'

describe('legal-pages-defaults', () => {
  it('zawiera domyślne szablony dla regulaminu i polityki prywatności', () => {
    expect(LEGAL_PAGE_SLUGS).toEqual(['regulamin', 'polityka-prywatnosci'])
    expect(DEFAULT_LEGAL_PAGES.regulamin.title).toContain('Regulamin')
    expect(DEFAULT_LEGAL_PAGES.regulamin.contentHtml).toContain('<h2>')
    expect(DEFAULT_LEGAL_PAGES['polityka-prywatnosci'].title).toContain('Polityka prywatności')
    expect(DEFAULT_LEGAL_PAGES['polityka-prywatnosci'].contentHtml).toContain('RODO')
  })

  it('sanitizeLegalHtml usuwa skrypty, style i atrybuty zdarzeń', () => {
    const dirty =
      '<h2 onclick="alert(1)">Tytuł</h2><script>alert(1)</script><p>Tekst</p><a href="javascript:evil()">Link</a>'
    const clean = sanitizeLegalHtml(dirty)
    expect(clean).not.toContain('<script')
    expect(clean).not.toContain('onclick')
    expect(clean).not.toContain('javascript:')
    expect(clean).toContain('<h2>Tytuł</h2>')
    expect(clean).toContain('<p>Tekst</p>')
    expect(clean).toContain('href="#"')
  })
})
