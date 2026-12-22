import {
  Archive,
  CheckCheck,
  Inbox,
  Loader2,
  Mail,
  RefreshCw,
  Reply,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type {
  ContactMessage,
  ContactMessageStatus,
} from '../hooks/useContactMessagesStore';

interface ContactMessagesViewProps {
  messages: ContactMessage[];
  loading: boolean;
  storageError: string | null;
  onRefresh: () => void;
  onUpdateMessage: (
    id: string,
    patch: { status?: ContactMessageStatus; adminNote?: string },
  ) => Promise<void>;
  onReplyMessage: (id: string, body: string) => Promise<void>;
  onDeleteMessage: (id: string) => Promise<void>;
}

const STATUS_META: Record<
  ContactMessageStatus,
  { label: string; badgeClass: string }
> = {
  new: {
    label: 'Nowa',
    badgeClass: 'bg-emerald-100 text-emerald-900 border border-emerald-200',
  },
  read: {
    label: 'Przeczytana',
    badgeClass: 'bg-stone-100 text-stone-700 border border-stone-200',
  },
  replied: {
    label: 'Odpowiedziano',
    badgeClass: 'bg-sky-100 text-sky-900 border border-sky-200',
  },
  archived: {
    label: 'Archiwum',
    badgeClass: 'bg-stone-100 text-stone-500 border border-stone-200',
  },
};

function formatDateTimePl(iso: string): string {
  const parsed = Date.parse(iso);
  if (Number.isNaN(parsed)) return iso;
  return new Intl.DateTimeFormat('pl-PL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}

export function ContactMessagesView({
  messages,
  loading,
  storageError,
  onRefresh,
  onUpdateMessage,
  onReplyMessage,
  onDeleteMessage,
}: ContactMessagesViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | ContactMessageStatus>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [lastSelected, setLastSelected] = useState<ContactMessage | null>(null);
  const [replyInput, setReplyInput] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [noteInput, setNoteInput] = useState('');
  const [noteSaveState, setNoteSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const selectedMessage = useMemo(
    () => messages.find((m) => m.id === selectedId) ?? null,
    [messages, selectedId],
  );
  const isDrawerOpen = selectedMessage !== null;
  const activeMessage = selectedMessage ?? lastSelected;

  useEffect(() => {
    setNoteSaveState('idle');
  }, [selectedId]);

  useEffect(() => {
    if (selectedMessage) {
      setLastSelected(selectedMessage);
      setNoteInput(selectedMessage.adminNote);
      setReplyInput('');
      setConfirmDelete(false);
    }
  }, [selectedMessage]);

  useEffect(() => {
    if (!isDrawerOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedId(null);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isDrawerOpen]);

  const counts = useMemo(() => {
    const map: Record<'all' | ContactMessageStatus, number> = {
      all: messages.length,
      new: 0,
      read: 0,
      replied: 0,
      archived: 0,
    };
    for (const m of messages) {
      map[m.status] += 1;
    }
    return map;
  }, [messages]);

  const filteredMessages = useMemo(() => {
    if (statusFilter === 'all') return messages;
    return messages.filter((m) => m.status === statusFilter);
  }, [messages, statusFilter]);

  const handleOpenMessage = (msg: ContactMessage) => {
    setSelectedId(msg.id);
    if (msg.status === 'new') {
      void onUpdateMessage(msg.id, { status: 'read' });
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-stone-50 pb-24 sm:pb-8">
      <div className="mx-auto w-full max-w-5xl space-y-5 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold text-stone-900">
              Wiadomości z formularza kontaktowego
            </h1>
            <p className="text-xs text-stone-500">
              Zgłoszenia wysłane przez gości ze strony /kontakt.
            </p>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3.5 text-xs font-medium text-stone-700 transition hover:bg-stone-100 sm:h-8 sm:px-3"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Odśwież
          </button>
        </div>

        {storageError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-900"
          >
            {storageError}
          </div>
        )}

        {/* Filtry statusu */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'Wszystkie' },
              { id: 'new', label: 'Nowe' },
              { id: 'read', label: 'Przeczytane' },
              { id: 'replied', label: 'Odpowiedziano' },
              { id: 'archived', label: 'Archiwum' },
            ] as Array<{ id: 'all' | ContactMessageStatus; label: string }>
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition ${
                  active
                    ? 'border-emerald-700 bg-emerald-700 text-white'
                    : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                    active ? 'bg-white/20 text-white' : 'bg-stone-100 text-stone-600'
                  }`}
                >
                  {counts[tab.id]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Lista wiadomości */}
        {loading ? (
          <div className="rounded-xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
            Ładowanie wiadomości...
          </div>
        ) : filteredMessages.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center">
            <Inbox className="mx-auto h-8 w-8 text-stone-300" />
            <p className="mt-2 text-sm font-medium text-stone-700">
              Brak wiadomości w tej kategorii
            </p>
            <p className="mt-1 text-xs text-stone-500">
              Nowe zapytania z formularza /kontakt pojawią się tutaj automatycznie.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-stone-200 overflow-hidden rounded-xl border border-stone-200 bg-white">
            {filteredMessages.map((msg) => {
              const meta = STATUS_META[msg.status];
              const isNew = msg.status === 'new';
              return (
                <button
                  key={msg.id}
                  type="button"
                  onClick={() => handleOpenMessage(msg)}
                  className={`flex w-full items-start justify-between gap-4 px-4 py-3.5 text-left transition hover:bg-stone-50 ${
                    isNew ? 'bg-emerald-50/40' : ''
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-sm ${
                          isNew ? 'font-bold text-stone-950' : 'font-semibold text-stone-900'
                        }`}
                      >
                        {msg.senderName}
                      </span>
                      <span className="text-xs text-stone-500">{msg.senderEmail}</span>
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-stone-600">{msg.message}</p>
                  </div>

                  <span className="shrink-0 text-[11px] text-stone-400 tabular-nums">
                    {formatDateTimePl(msg.createdAt)}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Niezależne tło wysuwanego panelu */}
      <div
        onClick={() => setSelectedId(null)}
        aria-hidden="true"
        className={`fixed inset-0 z-40 bg-stone-950/30 transition-opacity duration-200 ease-out ${
          isDrawerOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      {/* Prawy wysuwany drawer ze szczegółami wiadomości */}
      <div
        role="dialog"
        aria-modal={isDrawerOpen}
        aria-hidden={!isDrawerOpen}
        aria-labelledby="contact-drawer-title"
        inert={!isDrawerOpen || undefined}
        style={{
          transform: isDrawerOpen ? 'translate3d(0, 0, 0)' : 'translate3d(100%, 0, 0)',
          transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
          contain: 'layout paint style',
        }}
        className={`fixed top-0 right-0 z-50 flex h-dvh w-full max-w-sm flex-col border-l border-stone-200 bg-white shadow-[-8px_0_24px_-12px_rgba(28,25,23,0.2)] will-change-transform sm:w-96 lg:w-1/4 lg:min-w-[340px] lg:max-w-none ${
          isDrawerOpen ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        {activeMessage && (
          <>
            <div className="flex shrink-0 items-center justify-between border-b border-stone-200 px-5 py-3.5">
              <div className="min-w-0">
                <h2
                  id="contact-drawer-title"
                  className="truncate text-base font-semibold text-stone-900"
                >
                  {activeMessage.senderName}
                </h2>
                <p className="mt-0.5 truncate text-xs text-stone-500">
                  {activeMessage.senderEmail} · {formatDateTimePl(activeMessage.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Zamknij"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
              {/* Treść wiadomości */}
              <div className="space-y-2 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-stone-900">
                    Treść wiadomości
                  </span>
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_META[activeMessage.status].badgeClass}`}
                  >
                    {STATUS_META[activeMessage.status].label}
                  </span>
                </div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-stone-800">
                  {activeMessage.message}
                </p>
              </div>

              {/* Odpowiedzi w systemie */}
              <div className="space-y-3">
                <span className="block text-xs font-semibold text-stone-900">
                  Odpowiedzi w systemie
                  {activeMessage.replies.length > 0 && (
                    <span className="ml-1.5 text-[11px] font-normal text-stone-500">
                      ({activeMessage.replies.length})
                    </span>
                  )}
                </span>

                {activeMessage.replies.length > 0 && (
                  <div className="space-y-2">
                    {activeMessage.replies.map((reply) => (
                      <div
                        key={reply.id}
                        className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-900/75">
                          <span className="font-semibold text-emerald-950">
                            Pensjonat Jaśmin
                          </span>
                          <span className="tabular-nums">
                            {formatDateTimePl(reply.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-stone-800">
                          {reply.body}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const trimmed = replyInput.trim();
                    if (!trimmed || sendingReply) return;
                    setSendingReply(true);
                    try {
                      await onReplyMessage(activeMessage.id, trimmed);
                      setReplyInput('');
                    } finally {
                      setSendingReply(false);
                    }
                  }}
                  className="space-y-2"
                >
                  <textarea
                    rows={3}
                    value={replyInput}
                    onChange={(e) => setReplyInput(e.target.value)}
                    placeholder="Napisz odpowiedź na wiadomość..."
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                  />
                  <button
                    type="submit"
                    disabled={!replyInput.trim() || sendingReply}
                    className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {sendingReply ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    {sendingReply ? 'Zapisywanie odpowiedzi...' : 'Wyślij odpowiedź'}
                  </button>
                </form>
              </div>

              {/* Status wiadomości */}
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-stone-900">
                  Zmień status
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { value: 'new', label: 'Nowa', icon: Mail },
                      { value: 'read', label: 'Przeczytana', icon: CheckCheck },
                      { value: 'replied', label: 'Odpowiedziano', icon: Reply },
                      { value: 'archived', label: 'Archiwum', icon: Archive },
                    ] as Array<{
                      value: ContactMessageStatus;
                      label: string;
                      icon: typeof Mail;
                    }>
                  ).map(({ value, label, icon: Icon }) => {
                    const isCurrent = activeMessage.status === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() =>
                          void onUpdateMessage(activeMessage.id, { status: value })
                        }
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-[11px] font-semibold transition ${
                          isCurrent
                            ? 'border-emerald-700 bg-emerald-700 text-white'
                            : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-100'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Notatka wewnętrzna */}
              <div className="space-y-2 border-t border-stone-200 pt-4">
                <label
                  htmlFor="contact-admin-note"
                  className="block text-xs font-semibold text-stone-900"
                >
                  Notatka wewnętrzna
                </label>
                <textarea
                  id="contact-admin-note"
                  rows={3}
                  value={noteInput}
                  onChange={(e) => {
                    setNoteInput(e.target.value);
                    if (noteSaveState !== 'idle') setNoteSaveState('idle');
                  }}
                  placeholder="Np. Wysłano ofertę na apartament Sosnowy..."
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                />
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    disabled={noteSaveState === 'saving'}
                    onClick={async () => {
                      setNoteSaveState('saving');
                      await onUpdateMessage(activeMessage.id, { adminNote: noteInput });
                      setNoteSaveState('saved');
                    }}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 transition hover:bg-stone-100 disabled:opacity-60"
                  >
                    {noteSaveState === 'saving' ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Zapisywanie...
                      </>
                    ) : (
                      'Zapisz notatkę'
                    )}
                  </button>
                  {noteSaveState === 'saved' && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                      <CheckCheck className="h-3.5 w-3.5" />
                      Zapisano
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center justify-between border-t border-stone-200 px-5 py-3.5">
              {confirmDelete ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = activeMessage.id;
                      setSelectedId(null);
                      void onDeleteMessage(targetId);
                    }}
                    className="h-8 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white transition hover:bg-rose-700"
                  >
                    Potwierdź usunięcie
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="h-8 rounded-lg px-2 text-xs font-medium text-stone-600 hover:bg-stone-100"
                  >
                    Anuluj
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-rose-700 transition hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Usuń
                </button>
              )}

              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="h-9 rounded-lg border border-stone-200 bg-white px-3.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50"
              >
                Zamknij
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
