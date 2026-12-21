'use client'

import { ArrowRight, Menu, Waves, X } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

export function BrandLogo({ href = '/' }: { href?: string }) {
  const content = (
    <>
      <span className="brand-mark">
        <Waves aria-hidden="true" className="size-5" />
      </span>
      <span className="flex flex-col leading-tight">
        <span className="brand-name">JAŚMIN</span>
        <span className="brand-place">ROWY · APARTAMENTY</span>
      </span>
    </>
  )

  if (href.startsWith('#')) {
    return (
      <a className="brand flex items-center gap-3" href={href} aria-label="Jaśmin Rowy — strona główna">
        {content}
      </a>
    )
  }

  return (
    <Link className="brand flex items-center gap-3" href={href} aria-label="Jaśmin Rowy — strona główna">
      {content}
    </Link>
  )
}

interface SiteHeaderProps {
  isHome?: boolean
  activePath?: string
  bordered?: boolean
}

export default function SiteHeader({
  isHome = false,
  activePath,
  bordered = !isHome,
}: SiteHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const prefix = isHome ? '' : '/'

  return (
    <>
      <div className="announcement flex items-center justify-center gap-2 px-4 py-2 text-center text-xs font-medium tracking-wide sm:text-sm">
        <Waves aria-hidden="true" className="size-4" />
        <span>Rezerwacja bezpośrednia bez prowizji · Rowy</span>
        <ArrowRight aria-hidden="true" className="size-3.5" />
      </div>

      <header className={`site-header${bordered ? ' border-b border-[#e7e3da]' : ''}`}>
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <BrandLogo href={isHome ? '#top' : '/'} />

          <nav className="hidden items-center gap-8 text-sm font-medium md:flex" aria-label="Nawigacja główna">
            <Link className="nav-link" href={`${prefix}#oferty`}>Apartamenty</Link>
            <Link className="nav-link" href={`${prefix}#galeria`}>Galeria</Link>
            <Link className="nav-link" href={`${prefix}#okolica`}>Atrakcje</Link>
            <Link className="nav-link" href={`${prefix}#dlaczego`}>Dlaczego Jaśmin?</Link>
            <Link
              className={`nav-link${activePath === '/kontakt' ? ' text-[#B29668]' : ''}`}
              href="/kontakt"
              aria-current={activePath === '/kontakt' ? 'page' : undefined}
            >
              Kontakt
            </Link>
          </nav>

          <Link
            className="header-cta hidden items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold md:inline-flex"
            href={`${prefix}#oferty`}
          >
            Znajdź pobyt <ArrowRight aria-hidden="true" className="size-4" />
          </Link>

          <button
            type="button"
            className="mobile-menu md:hidden"
            aria-label={mobileMenuOpen ? 'Zamknij menu' : 'Otwórz menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            {mobileMenuOpen ? <X aria-hidden="true" className="size-5" /> : <Menu aria-hidden="true" className="size-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Nawigacja mobilna"
            className="border-t border-[#e7e3da] bg-[#FCFAF6] px-5 py-3 md:hidden"
          >
            <div className="flex flex-col divide-y divide-[#e7e3da] text-sm font-medium">
              <Link className="py-3 text-[#0B281B]" href={`${prefix}#oferty`} onClick={() => setMobileMenuOpen(false)}>
                Apartamenty
              </Link>
              <Link className="py-3 text-[#0B281B]" href={`${prefix}#galeria`} onClick={() => setMobileMenuOpen(false)}>
                Galeria
              </Link>
              <Link className="py-3 text-[#0B281B]" href={`${prefix}#okolica`} onClick={() => setMobileMenuOpen(false)}>
                Okolica
              </Link>
              <Link className="py-3 text-[#0B281B]" href={`${prefix}#dlaczego`} onClick={() => setMobileMenuOpen(false)}>
                Dlaczego Jaśmin?
              </Link>
              <Link
                className={`py-3 ${activePath === '/kontakt' ? 'font-semibold text-[#B29668]' : 'text-[#0B281B]'}`}
                href="/kontakt"
                aria-current={activePath === '/kontakt' ? 'page' : undefined}
                onClick={() => setMobileMenuOpen(false)}
              >
                Kontakt
              </Link>
            </div>
          </nav>
        )}
      </header>
    </>
  )
}
