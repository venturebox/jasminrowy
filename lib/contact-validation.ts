export interface ContactFormInput {
  name: string;
  email: string;
  message: string;
  /** Ukryte pole honeypot — powinno pozostać puste. */
  website?: string;
}

export interface ValidatedContactData {
  name: string;
  email: string;
  message: string;
}

export type ContactValidationResult =
  | { ok: true; data: ValidatedContactData }
  | { ok: false; error: string; isSpam?: boolean };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateContactInput(
  input: ContactFormInput,
): ContactValidationResult {
  if ((input.website ?? '').trim().length > 0) {
    return {
      ok: false,
      error: 'Nie udało się wysłać wiadomości.',
      isSpam: true,
    };
  }

  const name = input.name.trim();
  const email = input.email.trim();
  const message = input.message.trim();

  if (name.length < 2) {
    return { ok: false, error: 'Podaj imię (minimum 2 znaki).' };
  }
  if (name.length > 120) {
    return { ok: false, error: 'Imię jest za długie (maksymalnie 120 znaków).' };
  }

  if (!EMAIL_RE.test(email) || email.length > 160) {
    return { ok: false, error: 'Podaj poprawny adres e-mail.' };
  }

  if (message.length < 10) {
    return {
      ok: false,
      error: 'Wiadomość jest za krótka (minimum 10 znaków).',
    };
  }
  if (message.length > 4000) {
    return {
      ok: false,
      error: 'Wiadomość jest za długa (maksymalnie 4000 znaków).',
    };
  }

  return {
    ok: true,
    data: { name, email, message },
  };
}
