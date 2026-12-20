import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { LEGAL_PAGE_META, type LegalPageData } from '@/lib/legal-pages-defaults'

interface LegalPageViewProps {
  page: LegalPageData
}

function formatUpdatedDate(iso: string): string {
  const parsed = Date.parse(iso)
  if (Number.isNaN(parsed)) return ''
  return new Intl.DateTimeFormat('pl-PL', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(parsed)
}

export default function LegalPageView({ page }: LegalPageViewProps) {
  const meta = LEGAL_PAGE_META[page.slug]
  const otherSlug = page.slug === 'regulamin' ? 'polityka-prywatnosci' : 'regulamin'
  const otherMeta = LEGAL_PAGE_META[otherSlug]
  const formattedDate = formatUpdatedDate(page.updatedAt)

  return (
    <main className="min-h-screen bg-[#FCFAF6] text-[#0B281B]">
      <header className="border-b border-[#e7e3da] bg-[#FCFAF6]">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link
            className="brand flex items-center gap-3"
            href="/"
            aria-label="Jaśmin Rowy — strona główna"
          >
            <span className="brand-mark font-serif text-lg font-bold" aria-hidden="true">
              J
            </span>
            <span className="flex flex-col leading-none">
              <span className="brand-name">JAŚMIN</span>
              <span className="brand-place">ROWY · NAD MORZEM</span>
            </span>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-[#e7e3da] bg-white px-4 py-2 text-xs font-semibold text-[#0B281B] transition hover:border-[#B29668] hover:text-[#B29668]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Strona główna
          </Link>
        </div>
      </header>

      <article className="mx-auto max-w-4xl px-5 py-10 sm:px-8 sm:py-14">
        <div className="mb-8 border-b border-[#e7e3da] pb-6">
          <p className="text-[11px] font-bold tracking-[0.18em] text-[#698987] uppercase">
            PENSJONAT JAŚMIN · DOKUMENT INFORMACYJNY
          </p>
          <h1 className="mt-2 font-serif text-3xl font-normal tracking-tight text-[#0B281B] sm:text-4xl">
            {page.title}
          </h1>
          {formattedDate && (
            <p className="mt-2 text-xs text-[#698987]">
              Ostatnia aktualizacja: <time dateTime={page.updatedAt}>{formattedDate}</time>
            </p>
          )}
          <p className="mt-3 text-sm text-[#698987]">{meta.description}</p>
        </div>

        <div
          className="rounded-2xl border border-[#e7e3da] bg-white p-6 shadow-xs sm:p-10 [&_a]:font-medium [&_a]:text-[#0B281B] [&_a]:underline [&_a]:decoration-[#B29668] [&_a]:underline-offset-4 hover:[&_a]:text-[#698987] [&_h1]:mt-7 [&_h1]:mb-3 [&_h1]:font-serif [&_h1]:text-2xl [&_h1]:text-[#0B281B] [&_h2]:mt-7 [&_h2]:mb-3 [&_h2]:font-serif [&_h2]:text-xl [&_h2]:font-normal [&_h2]:text-[#0B281B] first:[&_h2]:mt-0 [&_h3]:mt-5 [&_h3]:mb-2 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:text-[#0B281B] [&_li]:leading-relaxed [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-5 [&_ol]:text-[15px] [&_ol]:text-stone-700 [&_p]:my-3 [&_p]:text-[15px] [&_p]:leading-relaxed [&_p]:text-stone-700 [&_strong]:font-semibold [&_strong]:text-[#0B281B] [&_ul]:my-3 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5 [&_ul]:text-[15px] [&_ul]:text-stone-700"
          dangerouslySetInnerHTML={{ __html: page.contentHtml }}
        />

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#e7e3da] pt-6 text-xs text-[#698987]">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 font-medium text-[#0B281B] hover:text-[#B29668]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Wróć na stronę główną
          </Link>

          <Link
            href={otherMeta.publicPath}
            className="font-medium text-[#0B281B] underline decoration-[#e7e3da] underline-offset-4 hover:text-[#B29668]"
          >
            Zobacz również: {otherMeta.label}
          </Link>
        </div>
      </article>

      <footer className="site-footer">
        <div className="mx-auto flex max-w-4xl flex-col gap-4 px-5 py-7 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <Link className="footer-brand" href="/">
            JAŚMIN <span>ROWY</span>
          </Link>
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#698987]">
            <Link href="/kontakt" className="hover:text-[#0B281B] hover:underline">
              Kontakt
            </Link>
            <Link href="/regulamin" className="hover:text-[#0B281B] hover:underline">
              Regulamin
            </Link>
            <Link href="/polityka-prywatnosci" className="hover:text-[#0B281B] hover:underline">
              Polityka prywatności
            </Link>
          </div>
          <span className="text-xs text-[#698987]">© {new Date().getFullYear()} Pensjonat Jaśmin</span>
        </div>
      </footer>
    </main>
  )
}
