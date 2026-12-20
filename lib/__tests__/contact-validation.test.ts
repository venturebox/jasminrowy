import { describe, expect, it } from 'vitest';
import { validateContactInput } from '../contact-validation';

describe('validateContactInput', () => {
  it('akceptuje poprawne dane i przycina białe znaki', () => {
    const result = validateContactInput({
      name: '  Anna Kowalska  ',
      email: '  anna@example.com ',
      message: '  Dzień dobry, czy apartament Sosnowy jest wolny w lipcu?  ',
      website: '',
    });

    expect(result).toEqual({
      ok: true,
      data: {
        name: 'Anna Kowalska',
        email: 'anna@example.com',
        message: 'Dzień dobry, czy apartament Sosnowy jest wolny w lipcu?',
      },
    });
  });

  it('odrzuca zbyt krótkie imię', () => {
    const result = validateContactInput({
      name: 'A',
      email: 'anna@example.com',
      message: 'Poproszę o informację o terminie.',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('imię');
    }
  });

  it('odrzuca niepoprawny adres e-mail', () => {
    const result = validateContactInput({
      name: 'Anna',
      email: 'anna-bez-malpy',
      message: 'Poproszę o informację o terminie.',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('e-mail');
    }
  });

  it('odrzuca zbyt krótką wiadomość', () => {
    const result = validateContactInput({
      name: 'Anna',
      email: 'anna@example.com',
      message: 'Hej',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('krótka');
    }
  });

  it('blokuje zgłoszenie, gdy wypełnione jest pole honeypot', () => {
    const result = validateContactInput({
      name: 'Bot',
      email: 'bot@spam.example',
      message: 'Kup tanie linki SEO już teraz!',
      website: 'https://spam.example',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.isSpam).toBe(true);
    }
  });
});
