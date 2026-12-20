'use client'

import { ArrowLeft, CheckCircle2, Loader2, Mail, MapPin, Send } from 'lucide-react'
import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { submitContactMessageAction } from '@/app/(site)/kontakt/actions'
import { validateContactInput } from '@/lib/contact-validation'

export default function ContactPageView() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [website, setWebsite] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    const validation = validateContactInput({ name, email, message, website })
    if (!validation.ok) {
      setError(validation.error)
      return
    }

    setSubmitting(true)
    try {
      const result = await submitContactMessageAction({
        name,
        email,
        message,
        website,
      })
      if (!result.ok) {
        setError(result.error ?? 'Nie udało się wysłać wiadomości.')
        return
      }
      setSent(true)
      setName('')
      setEmail('')
      setMessage('')
      setWebsite('')
    } catch {
      setError('Wystąpił błąd połączenia. Spróbuj ponownie za chwilę.')
    } finally {
      setSubmitting(false)
    }
  }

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

      <section className="mx-auto max-w-4xl px-5 py-10 sm:px-8 sm:py-14">
        <div className="mb-8 border-b border-[#e7e3da] pb-6">
          <p className="text-[11px] font-bold tracking-[0.18em] text-[#698987] uppercase">
            PENSJONAT JAŚMIN · ROWY
          </p>
          <h1 className="mt-2 font-serif text-3xl font-normal tracking-tight text-[#0B281B] sm:text-4xl">
            Kontakt
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-[#698987]">
            Masz pytanie o wolne terminy, dojazd lub wyposażenie apartamentu? Napisz do nas przez formularz lub bezpośrednio na adres e-mail.
          </p>
        </div>

        <div className="grid gap-8 md:grid-cols-[1fr_1.5fr] md:items-start">
          {/* Podstawowe dane obiektu */}
          <aside className="space-y-4 border-b border-[#e7e3da] pb-6 md:rounded-xl md:border md:bg-white md:p-6 md:shadow-xs">
            <h2 className="font-serif text-xl font-normal text-[#0B281B]">
              Pensjonat Jaśmin
            </h2>
            <p className="text-sm leading-relaxed text-[#698987]">
              Odpowiadamy możliwie najszybciej — zazwyczaj tego samego dnia.
            </p>

            <div className="space-y-3 border-t border-[#e7e3da] pt-4 text-sm">
              <a
                href="mailto:rezerwacje@jasminrowy.pl"
                className="flex items-center gap-3 font-medium text-[#0B281B] transition hover:text-[#B29668]"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#FCFAF6] text-[#B29668]">
                  <Mail className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>rezerwacje@jasminrowy.pl</span>
              </a>

              <div className="flex items-center gap-3 text-[#698987]">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#FCFAF6] text-[#698987]">
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>Rowy, woj. pomorskie</span>
              </div>
            </div>
          </aside>

          {/* Formularz kontaktowy */}
          <div className="rounded-xl border border-[#e7e3da] bg-white p-5 shadow-xs sm:p-8">
            {sent ? (
              <div className="space-y-4 py-4 text-center sm:py-6">
                <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-50 text-emerald-700">
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="font-serif text-2xl font-normal text-[#0B281B]">
                  Dziękujemy za wiadomość
                </h2>
                <p className="mx-auto max-w-md text-sm text-[#698987]">
                  Twoje zgłoszenie zostało zapisane. Odpowiemy na podany adres e-mail najszybciej jak to możliwe.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setSent(false)}
                    className="inline-flex items-center gap-2 rounded-full border border-[#e7e3da] bg-[#FCFAF6] px-5 py-2.5 text-xs font-semibold text-[#0B281B] transition hover:border-[#B29668] hover:text-[#B29668]"
                  >
                    Wyślij kolejną wiadomość
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {/* Honeypot */}
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="contact-website">Strona WWW</label>
                  <input
                    id="contact-website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-name"
                    className="mb-1.5 block text-xs font-semibold tracking-wide text-[#0B281B]"
                  >
                    Imię
                  </label>
                  <input
                    id="contact-name"
                    name="name"
                    type="text"
                    required
                    autoComplete="name"
                    placeholder="Np. Anna"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#e7e3da] bg-[#FCFAF6]/60 px-3.5 text-sm text-[#0B281B] placeholder:text-stone-400 focus:border-[#0B281B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B281B]/10"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-email"
                    className="mb-1.5 block text-xs font-semibold tracking-wide text-[#0B281B]"
                  >
                    Adres e-mail
                  </label>
                  <input
                    id="contact-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="marta.nowak@poczta.pl"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#e7e3da] bg-[#FCFAF6]/60 px-3.5 text-sm text-[#0B281B] placeholder:text-stone-400 focus:border-[#0B281B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B281B]/10"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-message"
                    className="mb-1.5 block text-xs font-semibold tracking-wide text-[#0B281B]"
                  >
                    Wiadomość
                  </label>
                  <textarea
                    id="contact-message"
                    name="message"
                    required
                    rows={5}
                    placeholder="Napisz, w czym możemy pomóc (np. termin pobytu, liczba osób, pytanie o apartament)..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full rounded-xl border border-[#e7e3da] bg-[#FCFAF6]/60 px-3.5 py-2.5 text-sm text-[#0B281B] placeholder:text-stone-400 focus:border-[#0B281B] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B281B]/10"
                  />
                </div>

                {error && (
                  <p
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
                  >
                    {error}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <p className="text-[11px] text-[#698987]">
                    Wysyłając wiadomość, akceptujesz{' '}
                    <Link
                      href="/polityka-prywatnosci"
                      className="underline decoration-[#B29668] underline-offset-2 hover:text-[#0B281B]"
                    >
                      Politykę prywatności
                    </Link>
                    .
                  </p>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex h-11 items-center gap-2 rounded-full bg-[#0B281B] px-6 text-sm font-semibold text-white transition hover:bg-[#133b29] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Wysyłanie...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" aria-hidden="true" />
                        Wyślij wiadomość
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>

      <footer className="site-footer">
        <div className="mx-auto flex max-w-4xl flex-col gap-4 px-5 py-7 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <Link className="footer-brand" href="/">
            JAŚMIN <span>ROWY</span>
          </Link>
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#698987]">
            <Link href="/kontakt" className="font-medium text-[#0B281B] hover:underline">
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
