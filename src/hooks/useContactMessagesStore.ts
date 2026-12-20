import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export type ContactMessageStatus = 'new' | 'read' | 'replied' | 'archived';

export interface ContactMessage {
  id: string;
  senderName: string;
  senderEmail: string;
  message: string;
  status: ContactMessageStatus;
  adminNote: string;
  createdAt: string;
  updatedAt: string;
}

interface ContactMessageRow {
  id: string;
  sender_name: string;
  sender_email: string;
  message: string;
  status: ContactMessageStatus;
  admin_note: string | null;
  created_at: string;
  updated_at: string;
}

function mapRow(row: ContactMessageRow): ContactMessage {
  return {
    id: row.id,
    senderName: row.sender_name,
    senderEmail: row.sender_email,
    message: row.message,
    status: row.status,
    adminNote: row.admin_note ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function useContactMessagesStore() {
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const supabase = createClient();
      const { data, error: fetchError } = await supabase
        .from('contact_messages')
        .select('id, sender_name, sender_email, message, status, admin_note, created_at, updated_at')
        .order('created_at', { ascending: false });

      if (fetchError) throw fetchError;
      setMessages(((data ?? []) as ContactMessageRow[]).map(mapRow));
      setError(null);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Nie udało się pobrać wiadomości kontaktowych z Supabase.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const updateMessage = useCallback(
    async (
      id: string,
      patch: { status?: ContactMessageStatus; adminNote?: string },
    ) => {
      const updatedAt = new Date().toISOString();
      setMessages((prev) =>
        prev.map((m) =>
          m.id === id
            ? {
                ...m,
                status: patch.status ?? m.status,
                adminNote: patch.adminNote !== undefined ? patch.adminNote : m.adminNote,
                updatedAt,
              }
            : m,
        ),
      );

      const dbPatch: Record<string, unknown> = { updated_at: updatedAt };
      if (patch.status !== undefined) dbPatch.status = patch.status;
      if (patch.adminNote !== undefined) {
        dbPatch.admin_note = patch.adminNote.trim() || null;
      }

      const supabase = createClient();
      const { error: updateError } = await supabase
        .from('contact_messages')
        .update(dbPatch)
        .eq('id', id);

      if (updateError) {
        setError(`Nie udało się zaktualizować wiadomości: ${updateError.message}`);
        void refresh();
      } else {
        setError(null);
      }
    },
    [refresh],
  );

  const deleteMessage = useCallback(
    async (id: string) => {
      setMessages((prev) => prev.filter((m) => m.id !== id));

      const supabase = createClient();
      const { error: deleteError } = await supabase
        .from('contact_messages')
        .delete()
        .eq('id', id);

      if (deleteError) {
        setError(`Nie udało się usunąć wiadomości: ${deleteError.message}`);
        void refresh();
      } else {
        setError(null);
      }
    },
    [refresh],
  );

  return {
    messages,
    loading,
    error,
    refresh,
    updateMessage,
    deleteMessage,
  };
}
