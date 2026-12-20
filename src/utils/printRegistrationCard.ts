import { formatCurrencyPl, formatDatePl, formatNightsPl } from './dateUtils';

export interface RegistrationCardData {
  reservationId: string;
  guestName: string;
  guestPhone?: string;
  guestEmail?: string;
  roomTypeName?: string;
  unitLabel?: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  guestsCount: number;
  totalCost?: number;
  paidAmount?: number;
  remainingAmount?: number;
  notes?: string;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function buildRegistrationCardHtml(data: RegistrationCardData): string {
  const issuedDate = new Intl.DateTimeFormat('pl-PL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date());

  const roomDisplay = [data.unitLabel, data.roomTypeName].filter(Boolean).join(' · ') || '—';
  const companionCount = Math.max(0, data.guestsCount - 1);
  const companionRows = Array.from({ length: companionCount }, (_, idx) => {
    const lp = idx + 2;
    return `
      <tr>
        <td class="col-lp">${lp}.</td>
        <td class="col-name"></td>
        <td class="col-birth"></td>
        <td class="col-doc"></td>
      </tr>
    `;
  }).join('');

  const financeLine =
    typeof data.totalCost === 'number'
      ? `Razem: ${formatCurrencyPl(data.totalCost)} · Wpłacono: ${formatCurrencyPl(data.paidAmount ?? 0)} · Do zapłaty na miejscu: ${formatCurrencyPl(data.remainingAmount ?? 0)}`
      : '';

  return `<!DOCTYPE html>
<html lang="pl">
<head>
  <meta charset="utf-8" />
  <title>Karta meldunkowa — ${escapeHtml(data.guestName || 'Gość')}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm 14mm;
    }
    * {
      box-sizing: border-box;
    }
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #1c1917;
      font-size: 11px;
      line-height: 1.4;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page {
      max-width: 780px;
      margin: 0 auto;
    }
    .toolbar {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-bottom: 14px;
    }
    .toolbar button {
      border: 1px solid #065f46;
      background: #065f46;
      color: #fff;
      padding: 7px 14px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .toolbar button.secondary {
      background: #fff;
      color: #292524;
      border-color: #d6d3d1;
    }
    @media print {
      .toolbar {
        display: none !important;
      }
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-bottom: 2px solid #0b281b;
      padding-bottom: 10px;
      margin-bottom: 14px;
    }
    .brand {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #065f46;
    }
    .title {
      margin: 3px 0 0;
      font-size: 20px;
      font-weight: 700;
      letter-spacing: -0.01em;
      color: #0b281b;
    }
    .meta {
      text-align: right;
      font-size: 10px;
      color: #57534e;
    }
    .section {
      margin-bottom: 13px;
    }
    .section-title {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #0b281b;
      background: #f5f5f4;
      border-left: 3px solid #065f46;
      padding: 4px 8px;
      margin-bottom: 8px;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px 14px;
    }
    .grid-3 {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px 14px;
    }
    .span-2 {
      grid-column: span 2;
    }
    .field {
      border-bottom: 1px solid #a8a29e;
      padding-bottom: 3px;
      min-height: 30px;
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
    }
    .field-label {
      font-size: 9px;
      color: #57534e;
      margin-bottom: 2px;
    }
    .field-value {
      font-size: 11.5px;
      font-weight: 600;
      color: #1c1917;
      min-height: 15px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 4px;
    }
    th, td {
      border: 1px solid #d6d3d1;
      padding: 6px 8px;
      text-align: left;
      font-size: 10.5px;
    }
    th {
      background: #fafaf9;
      font-size: 9.5px;
      font-weight: 600;
      color: #44403c;
    }
    td {
      height: 24px;
    }
    .col-lp { width: 32px; text-align: center; }
    .col-birth { width: 115px; }
    .col-doc { width: 165px; }
    .notes-box {
      border: 1px solid #d6d3d1;
      border-radius: 4px;
      min-height: 44px;
      padding: 6px 8px;
      font-size: 10.5px;
      color: #292524;
    }
    .clause {
      font-size: 9.5px;
      color: #44403c;
      line-height: 1.45;
      background: #fafaf9;
      border: 1px solid #e7e5e4;
      border-radius: 4px;
      padding: 7px 9px;
      margin-top: 10px;
    }
    .signatures {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 28px;
      margin-top: 26px;
    }
    .sig-box {
      text-align: center;
    }
    .sig-line {
      border-top: 1px dashed #78716c;
      padding-top: 4px;
      font-size: 9.5px;
      color: #57534e;
    }
  </style>
</head>
<body>
  <div class="page">
    <div class="toolbar">
      <button type="button" class="secondary" onclick="window.close()">Zamknij</button>
      <button type="button" onclick="window.print()">Drukuj / Zapisz PDF</button>
    </div>

    <header class="header">
      <div>
        <div class="brand">Pensjonat Jaśmin · Rowy</div>
        <h1 class="title">KARTA MELDUNKOWA GOŚCIA</h1>
      </div>
      <div class="meta">
        <div>Nr rezerwacji: <strong>${escapeHtml(data.reservationId)}</strong></div>
        <div>Data wystawienia: <strong>${escapeHtml(issuedDate)}</strong></div>
      </div>
    </header>

    <section class="section">
      <div class="section-title">1. Informacje o pobycie</div>
      <div class="grid-3">
        <div class="field">
          <span class="field-label">Pokój / Apartament</span>
          <span class="field-value">${escapeHtml(roomDisplay)}</span>
        </div>
        <div class="field">
          <span class="field-label">Przyjazd (doba od 15:00)</span>
          <span class="field-value">${escapeHtml(formatDatePl(data.checkIn))}</span>
        </div>
        <div class="field">
          <span class="field-label">Wyjazd (doba do 10:00)</span>
          <span class="field-value">${escapeHtml(formatDatePl(data.checkOut))}</span>
        </div>
        <div class="field">
          <span class="field-label">Liczba nocy</span>
          <span class="field-value">${escapeHtml(data.nights >= 1 ? formatNightsPl(data.nights) : '—')}</span>
        </div>
        <div class="field">
          <span class="field-label">Liczba zgłoszonych osób</span>
          <span class="field-value">${data.guestsCount}</span>
        </div>
        <div class="field">
          <span class="field-label">Nr rejestracyjny pojazdu (parking)</span>
          <span class="field-value"></span>
        </div>
      </div>
      ${
        financeLine
          ? `<div class="field" style="margin-top:8px;">
              <span class="field-label">Rozliczenie pobytu</span>
              <span class="field-value" style="font-size:10.5px;font-weight:500;">${escapeHtml(financeLine)}</span>
            </div>`
          : ''
      }
    </section>

    <section class="section">
      <div class="section-title">2. Dane głównego gościa (osoba meldująca się)</div>
      <div class="grid">
        <div class="field">
          <span class="field-label">Imię i nazwisko</span>
          <span class="field-value">${escapeHtml(data.guestName || '')}</span>
        </div>
        <div class="field">
          <span class="field-label">Telefon kontaktowy</span>
          <span class="field-value">${escapeHtml(data.guestPhone || '')}</span>
        </div>
        <div class="field">
          <span class="field-label">Adres e-mail</span>
          <span class="field-value">${escapeHtml(data.guestEmail || '')}</span>
        </div>
        <div class="field">
          <span class="field-label">PESEL / Seria i nr dokumentu tożsamości</span>
          <span class="field-value"></span>
        </div>
        <div class="field span-2">
          <span class="field-label">Adres zamieszkania (ulica, nr domu/lok., kod pocztowy, miejscowość)</span>
          <span class="field-value"></span>
        </div>
      </div>
    </section>

    ${
      companionCount > 0
        ? `<section class="section">
            <div class="section-title">3. Osoby towarzyszące (do meldunku i opłaty miejscowej)</div>
            <table>
              <thead>
                <tr>
                  <th class="col-lp">Lp.</th>
                  <th>Imię i nazwisko</th>
                  <th class="col-birth">Data urodzenia</th>
                  <th class="col-doc">PESEL / Nr dokumentu</th>
                </tr>
              </thead>
              <tbody>
                ${companionRows}
              </tbody>
            </table>
          </section>`
        : ''
    }

    <section class="section">
      <div class="section-title">${companionCount > 0 ? '4' : '3'}. Opłata miejscowa i uwagi recepcji</div>
      <div class="grid" style="margin-bottom:8px;">
        <div class="field">
          <span class="field-label">Opłata miejscowa (klimatyczna) — kwota / pobrano</span>
          <span class="field-value"></span>
        </div>
        <div class="field">
          <span class="field-label">Wydano klucze / pilot / kod dostępu</span>
          <span class="field-value"></span>
        </div>
      </div>
      <div class="notes-box">
        <strong>Uwagi:</strong> ${escapeHtml(data.notes?.trim() || '')}
      </div>
    </section>

    <div class="clause">
      Potwierdzam poprawność powyższych danych oraz zapoznanie się z Regulaminem obiektu Pensjonat Jaśmin Rowy.
      Wyrażam zgodę na przetwarzanie moich danych osobowych w zakresie niezbędnym do realizacji usługi noclegowej,
      meldunku oraz rozliczenia opłaty miejscowej zgodnie z obowiązującymi przepisami (RODO).
    </div>

    <div class="signatures">
      <div class="sig-box">
        <div class="sig-line">Data i czytelny podpis Gościa</div>
      </div>
      <div class="sig-box">
        <div class="sig-line">Podpis osoby przyjmującej meldunek</div>
      </div>
    </div>
  </div>
  <script>
    window.addEventListener('load', () => {
      setTimeout(() => { window.print(); }, 180);
    });
  </script>
</body>
</html>`;
}

export function printRegistrationCard(data: RegistrationCardData): void {
  const html = buildRegistrationCardHtml(data);
  const printWindow = window.open('', '_blank', 'width=900,height=1100');

  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
    return;
  }

  // Fallback gdy przeglądarka zablokuje wyskakujące okno
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    iframe.remove();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => iframe.remove(), 1500);
  }, 200);
}
