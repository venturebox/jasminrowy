import { AlertCircle, ArrowLeft, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { Guest, GuestInput } from '../types/schedule';
import { normalizeSearchText, splitFullName } from '../utils/guestSearch';

interface NewGuestFormProps {
  initialQuery: string;
  initialPhone: string;
  existingGuests: Guest[];
  onBack: () => void;
  onCloseDrawer: () => void;
  onSaveGuest: (input: GuestInput) => void;
  onSelectExistingGuest: (guest: Guest) => void;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function NewGuestForm({
  initialQuery,
  initialPhone,
  existingGuests,
  onBack,
  onCloseDrawer,
  onSaveGuest,
  onSelectExistingGuest,
}: NewGuestFormProps) {
  const initialSplit = useMemo(() => splitFullName(initialQuery), [initialQuery]);

  const [firstName, setFirstName] = useState(initialSplit.firstName);
  const [lastName, setLastName] = useState(initialSplit.lastName);
  const [phone, setPhone] = useState(initialPhone);
  const [email, setEmail] = useState('');
  const [submittedOnce, setSubmittedOnce] = useState(false);

  const firstNameRef = useRef<HTMLInputElement>(null);
  const lastNameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      if (initialSplit.firstName && !initialSplit.lastName) {
        lastNameRef.current?.focus({ preventScroll: true });
      } else {
        firstNameRef.current?.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [initialSplit.firstName, initialSplit.lastName]);

  const trimmedFirst = firstName.trim();
  const trimmedLast = lastName.trim();
  const trimmedPhone = phone.trim();
  const trimmedEmail = email.trim();
  const fullName = `${trimmedFirst} ${trimmedLast}`.trim();

  const duplicateGuest = useMemo(() => {
    if (!fullName) return null;
    const normalized = normalizeSearchText(fullName);
    return (
      existingGuests.find((g) => normalizeSearchText(g.name) === normalized) ?? null
    );
  }, [existingGuests, fullName]);

  const validationError = useMemo(() => {
    if (!trimmedFirst) return 'Podaj imię klienta.';
    if (!trimmedLast) return 'Podaj nazwisko klienta.';
    if (trimmedEmail && !EMAIL_RE.test(trimmedEmail)) {
      return 'Podaj poprawny adres e-mail (np. jan@domena.pl).';
    }
    if (duplicateGuest) {
      return `Klient „${duplicateGuest.name}” już istnieje w bazie.`;
    }
    return null;
  }, [trimmedFirst, trimmedLast, trimmedEmail, duplicateGuest]);

  const showError =
    validationError !== null && (submittedOnce || duplicateGuest !== null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSubmittedOnce(true);
    if (validationError) return;

    onSaveGuest({
      firstName: trimmedFirst,
      lastName: trimmedLast,
      phone: trimmedPhone,
      email: trimmedEmail,
    });
  };

  return (
    <>
      {/* Nagłówek widoku Nowy klient */}
      <div className="flex shrink-0 items-center justify-between border-b border-stone-200 px-4 py-3.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Wróć do rezerwacji"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-stone-500 transition hover:bg-stone-100 hover:text-stone-900"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <h2
            id="reservation-modal-title"
            className="text-base font-semibold text-stone-900"
          >
            Nowy klient
          </h2>
        </div>

        <button
          type="button"
          onClick={onCloseDrawer}
          aria-label="Zamknij"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Formularz danych klienta */}
      <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {showError && (
            <div
              role="alert"
              className="flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span className="leading-relaxed font-medium">{validationError}</span>
              </div>
              {duplicateGuest && (
                <button
                  type="button"
                  onClick={() => onSelectExistingGuest(duplicateGuest)}
                  className="self-start rounded-md bg-white px-2.5 py-1 text-xs font-medium text-stone-800 shadow-2xs ring-1 ring-stone-200 transition hover:bg-stone-50"
                >
                  Użyj istniejącego klienta
                </button>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="new-guest-first-name"
              className="mb-1 block text-xs font-medium text-stone-700"
            >
              Imię *
            </label>
            <input
              ref={firstNameRef}
              id="new-guest-first-name"
              type="text"
              autoComplete="given-name"
              placeholder="np. Marek"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="h-10 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
            />
          </div>

          <div>
            <label
              htmlFor="new-guest-last-name"
              className="mb-1 block text-xs font-medium text-stone-700"
            >
              Nazwisko *
            </label>
            <input
              ref={lastNameRef}
              id="new-guest-last-name"
              type="text"
              autoComplete="family-name"
              placeholder="np. Kowalczyk"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="h-10 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
            />
          </div>

          <div>
            <label
              htmlFor="new-guest-phone"
              className="mb-1 block text-xs font-medium text-stone-700"
            >
              Telefon
            </label>
            <input
              id="new-guest-phone"
              type="tel"
              autoComplete="tel"
              placeholder="+48 604 218 930"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="h-10 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 placeholder:text-stone-400 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
            />
          </div>

          <div>
            <label
              htmlFor="new-guest-email"
              className="mb-1 block text-xs font-medium text-stone-700"
            >
              Adres e-mail
            </label>
            <input
              id="new-guest-email"
              type="email"
              autoComplete="email"
              placeholder="marek.kowalczyk@poczta.pl"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-10 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
            />
          </div>
        </div>

        {/* Przypięta dolna belka akcji */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-stone-200 bg-stone-50/70 px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:py-3.5">
          <button
            type="button"
            onClick={onBack}
            className="h-10 rounded-lg border border-stone-200 bg-white px-4 text-sm font-medium text-stone-700 transition hover:bg-stone-50 sm:h-9"
          >
            Wróć
          </button>
          <button
            type="submit"
            disabled={duplicateGuest !== null}
            className="h-10 rounded-lg bg-emerald-700 px-4 text-sm font-medium text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-stone-300 sm:h-9"
          >
            Zapisz klienta
          </button>
        </div>
      </form>
    </>
  );
}
