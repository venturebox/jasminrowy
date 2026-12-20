'use server'

import {
  validateContactInput,
  type ContactFormInput,
} from '@/lib/contact-validation'
import { createClient } from '@/lib/supabase/server'

export interface SubmitContactResult {
  ok: boolean
  error?: string
}

export async function submitContactMessageAction(
  input: ContactFormInput,
): Promise<SubmitContactResult> {
  const validated = validateContactInput(input)
  if (!validated.ok) {
    return { ok: false, error: validated.error }
  }

  const supabase = await createClient()
  const { error } = await supabase.from('contact_messages').insert({
    sender_name: validated.data.name,
    sender_email: validated.data.email,
    message: validated.data.message,
    status: 'new',
  })

  if (error) {
    return {
      ok: false,
      error: 'Nie udało się zapisać wiadomości. Spróbuj ponownie lub napisz na rezerwacje@jasminrowy.pl.',
    }
  }

  return { ok: true }
}
