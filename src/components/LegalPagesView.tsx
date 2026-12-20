'use client';

import {
  Check,
  ExternalLink,
  FileText,
  Loader2,
  RotateCcw,
  Save,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  DEFAULT_LEGAL_PAGES,
  LEGAL_PAGE_META,
  LEGAL_PAGE_SLUGS,
  type LegalPageData,
  type LegalPageSlug,
} from '@/lib/legal-pages-defaults';
import { WysiwygEditor } from './WysiwygEditor';

interface LegalPagesViewProps {
  pages: Record<LegalPageSlug, LegalPageData>;
  loading: boolean;
  storageError: string | null;
  onSavePage: (
    slug: LegalPageSlug,
    input: { title: string; contentHtml: string },
  ) => Promise<void>;
}

function formatDateTimePl(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return '';
  return new Intl.DateTimeFormat('pl-PL', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(ms);
}

export function LegalPagesView({
  pages,
  loading,
  storageError,
  onSavePage,
}: LegalPagesViewProps) {
  const [activeSlug, setActiveSlug] = useState<LegalPageSlug>('regulamin');
  const [titleDraft, setTitleDraft] = useState(pages.regulamin.title);
  const [htmlDraft, setHtmlDraft] = useState(pages.regulamin.contentHtml);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const currentSaved = pages[activeSlug];

  useEffect(() => {
    setTitleDraft(currentSaved.title);
    setHtmlDraft(currentSaved.contentHtml);
    setSaveMessage(null);
    setSaveError(null);
  }, [activeSlug, currentSaved.title, currentSaved.contentHtml]);

  const isDirty =
    titleDraft.trim() !== currentSaved.title.trim() ||
    htmlDraft.trim() !== currentSaved.contentHtml.trim();

  const handleRestoreTemplate = () => {
    const template = DEFAULT_LEGAL_PAGES[activeSlug];
    setTitleDraft(template.title);
    setHtmlDraft(template.contentHtml);
    setSaveMessage('Wczytano domyślny wzór. Kliknij „Zapisz zmiany”, aby opublikować.');
    setSaveError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    setSaveMessage(null);
    try {
      await onSavePage(activeSlug, {
        title: titleDraft,
        contentHtml: htmlDraft,
      });
      setSaveMessage('Zapisano zmiany i zaktualizowano stronę publiczną.');
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Nie udało się zapisać dokumentu.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-stone-50/60 px-4 py-6 pb-24 sm:px-6 sm:pb-10">
      <div className="mx-auto max-w-5xl space-y-6">
        {storageError && (
          <div
            role="alert"
            className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900"
          >
            Nie udało się połączyć z tabelą <code className="font-mono">legal_pages</code> w
            Supabase ({storageError}). Wyświetlane są lokalne wzory domyślne.
          </div>
        )}

        {/* Karty wyboru jednego z dwóch widoków WYSIWYG */}
        <div className="grid gap-3 sm:grid-cols-2">
          {LEGAL_PAGE_SLUGS.map((slug) => {
            const meta = LEGAL_PAGE_META[slug];
            const data = pages[slug];
            const isActive = activeSlug === slug;
            const Icon = slug === 'regulamin' ? FileText : ShieldCheck;

            return (
              <div
                key={slug}
                className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                  isActive
                    ? 'border-emerald-700 bg-white ring-1 ring-emerald-700/15 shadow-xs'
                    : 'border-stone-200 bg-white/70 hover:border-stone-300 hover:bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveSlug(slug)}
                    className="flex flex-1 items-start gap-3 text-left"
                  >
                    <span
                      className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg ${
                        isActive
                          ? 'bg-emerald-700 text-white'
                          : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-stone-900">{meta.label}</p>
                      <p className="mt-0.5 text-xs text-stone-500">{meta.description}</p>
                    </div>
                  </button>

                  <a
                    href={meta.publicPath}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-[11px] font-medium text-stone-700 transition hover:bg-stone-100 hover:text-stone-950"
                  >
                    <span>{meta.publicPath}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-stone-100 pt-2.5 text-[11px] text-stone-400">
                  <span>
                    Aktualizacja: {formatDateTimePl(data.updatedAt) || 'domyślny wzór'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveSlug(slug)}
                    className={`font-semibold ${
                      isActive ? 'text-emerald-700' : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    {isActive ? 'Aktywny w edytorze' : 'Edytuj stronę →'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Formularz WYSIWYG dla wybranej strony */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-stone-900">
                  Edycja: {LEGAL_PAGE_META[activeSlug].label}
                </h2>
                {isDirty && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                    Niezapisane zmiany
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-stone-500">
                Adres publiczny:{' '}
                <a
                  href={LEGAL_PAGE_META[activeSlug].publicPath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-emerald-700 underline underline-offset-2"
                >
                  {LEGAL_PAGE_META[activeSlug].publicPath}
                </a>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRestoreTemplate}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-3 text-xs font-medium text-stone-700 transition hover:bg-stone-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Przywróć wzór
              </button>
              <button
                type="submit"
                disabled={saving || loading}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Zapisz zmiany
              </button>
            </div>
          </div>

          {saveMessage && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900"
            >
              <Check className="h-4 w-4 shrink-0 text-emerald-700" />
              <span>{saveMessage}</span>
            </div>
          )}

          {saveError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {saveError}
            </div>
          )}

          <div>
            <label
              htmlFor="legal-page-title"
              className="mb-1.5 block text-xs font-semibold text-stone-700"
            >
              Tytuł strony (nagłówek H1)
            </label>
            <input
              id="legal-page-title"
              type="text"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              required
              className="h-10 w-full rounded-lg border border-stone-200 bg-stone-50/50 px-3 text-sm font-medium text-stone-900 focus:border-emerald-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-semibold text-stone-700">
              Treść dokumentu (edytor WYSIWYG)
            </span>
            <WysiwygEditor
              key={activeSlug}
              value={htmlDraft}
              onChange={setHtmlDraft}
              ariaLabel={`Edytor WYSIWYG: ${LEGAL_PAGE_META[activeSlug].label}`}
            />
          </div>
        </form>
      </div>
    </div>
  );
}
