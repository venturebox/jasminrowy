import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  Check,
  CreditCard,
  FileCheck2,
  Loader2,
  Printer,
  ReceiptText,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
  type DailyRatesMap,
  type InvoiceRecord,
  type PaymentMethod,
  type PaymentStatus,
  type Reservation,
  type ReservationFinance,
  type RoomType,
} from '../types/schedule';
import {
  diffDays,
  formatCurrencyPl,
  formatDatePl,
  formatNightsPl,
  todayIso,
} from '../utils/dateUtils';
import {
  calculateVatBreakdown,
  formatAmountExactPl,
  generateNextInvoiceNumber,
  resolveReservationFinance,
} from '../utils/finance';
import { calculateStayPrice } from '../utils/pricing';

interface ReservationFinanceViewProps {
  reservation: Reservation;
  roomType: RoomType | undefined;
  dailyRates?: DailyRatesMap;
  allReservations: Reservation[];
  backLabel: string;
  onBack: () => void;
  onOpenReservation?: (reservation: Reservation) => void;
  onSaveFinance: (
    reservationId: string,
    finance: ReservationFinance,
  ) => Promise<{ ok: boolean; error?: string }> | void;
}

const PAYMENT_STATUSES: PaymentStatus[] = ['unpaid', 'partial', 'paid'];
const PAYMENT_METHODS: PaymentMethod[] = ['transfer', 'card', 'blik', 'cash'];
const VAT_RATES = [8, 23, 0] as const;

const PAYMENT_STATUS_BADGE: Record<PaymentStatus, string> = {
  paid: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  partial: 'border-amber-200 bg-amber-50 text-amber-800',
  unpaid: 'border-rose-200 bg-rose-50 text-rose-800',
};

function printInvoiceDocument(
  invoice: InvoiceRecord,
  reservation: Reservation,
  roomType: RoomType | undefined,
  nights: number,
  paymentMethod: PaymentMethod | null,
) {
  const win = window.open('', '_blank', 'width=820,height=960');
  if (!win) return;

  const paymentLabel = paymentMethod ? PAYMENT_METHOD_LABEL[paymentMethod] : 'Do ustalenia';
  const serviceName = `Usługa noclegowa — ${roomType?.name ?? 'Pokój'} (${formatDatePl(reservation.checkIn)} – ${formatDatePl(reservation.checkOut)}, ${formatNightsPl(nights)})`;

  win.document.write(`<!doctype html>
<html lang="pl">
<head>
  <meta charset="UTF-8" />
  <title>Faktura ${invoice.number}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #1c1917; padding: 40px; max-width: 760px; margin: 0 auto; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #1c1917; padding-bottom: 16px; margin-bottom: 24px; }
    h1 { margin: 0; font-size: 22px; }
    .meta { font-size: 13px; color: #57534e; margin-top: 4px; }
    .parties { display: grid; grid-template-columns: 1fr 1fr; gap: 32px; margin-bottom: 28px; font-size: 13px; line-height: 1.5; }
    .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #78716c; margin-bottom: 6px; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 13px; }
    th, td { border-bottom: 1px solid #e7e5e4; padding: 10px 8px; text-align: left; }
    th { background: #fafaf9; font-size: 11px; text-transform: uppercase; color: #57534e; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .summary { margin-left: auto; width: 280px; font-size: 13px; }
    .summary-row { display: flex; justify-content: space-between; padding: 5px 0; }
    .summary-total { border-top: 2px solid #1c1917; margin-top: 6px; padding-top: 8px; font-weight: 700; font-size: 15px; }
    .footer { margin-top: 40px; font-size: 12px; color: #78716c; border-top: 1px solid #e7e5e4; padding-top: 12px; }
    @media print { body { padding: 20px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>Faktura VAT ${invoice.number}</h1>
      <div class="meta">Data wystawienia: ${formatDatePl(invoice.issuedAt)}</div>
    </div>
    <div style="text-align:right;font-size:13px;">
      <strong>Jaśminowy — Pokoje Wakacyjne</strong><br/>
      Forma płatności: ${paymentLabel}
    </div>
  </div>
  <div class="parties">
    <div>
      <div class="label">Sprzedawca</div>
      <strong>Jaśminowy — Pokoje Wakacyjne</strong><br/>
      ul. Jaśminowa 12, 84-120 Władysławowo<br/>
      NIP: 587-120-44-19
    </div>
    <div>
      <div class="label">Nabywca</div>
      <strong>${invoice.buyerName}</strong><br/>
      ${invoice.buyerAddress ? `${invoice.buyerAddress}<br/>` : ''}
      ${invoice.buyerNip ? `NIP: ${invoice.buyerNip}` : ''}
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Nazwa usługi</th>
        <th class="num">Ilość</th>
        <th class="num">Netto</th>
        <th class="num">VAT</th>
        <th class="num">Brutto</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>${serviceName}</td>
        <td class="num">1 usł.</td>
        <td class="num">${formatAmountExactPl(invoice.netAmount)}</td>
        <td class="num">${invoice.vatRate}%</td>
        <td class="num">${formatAmountExactPl(invoice.grossAmount)}</td>
      </tr>
    </tbody>
  </table>
  <div class="summary">
    <div class="summary-row"><span>Razem netto:</span><span>${formatAmountExactPl(invoice.netAmount)}</span></div>
    <div class="summary-row"><span>Podatek VAT (${invoice.vatRate}%):</span><span>${formatAmountExactPl(invoice.vatAmount)}</span></div>
    <div class="summary-row summary-total"><span>Do zapłaty brutto:</span><span>${formatAmountExactPl(invoice.grossAmount)}</span></div>
  </div>
  <div class="footer">Dokument wygenerowany w systemie Jaśminowy.</div>
</body>
</html>`);
  win.document.close();
  win.focus();
  win.print();
}

export function ReservationFinanceView({
  reservation,
  roomType,
  dailyRates,
  allReservations,
  backLabel,
  onBack,
  onOpenReservation,
  onSaveFinance,
}: ReservationFinanceViewProps) {
  const nights = Math.max(1, diffDays(reservation.checkIn, reservation.checkOut));
  const totalCost = calculateStayPrice(
    roomType,
    reservation.checkIn,
    reservation.checkOut,
    dailyRates,
  ).total;

  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('unpaid');
  const [paidAmount, setPaidAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null);
  const [paidAt, setPaidAt] = useState('');
  const [invoice, setInvoice] = useState<InvoiceRecord | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);

  // Pola formularza wystawiania faktury
  const [buyerName, setBuyerName] = useState('');
  const [buyerNip, setBuyerNip] = useState('');
  const [buyerAddress, setBuyerAddress] = useState('');
  const [vatRate, setVatRate] = useState<number>(8);

  useEffect(() => {
    setSaveState('idle');
    setSaveError(null);
  }, [reservation.id]);

  const resolvedFinance = useMemo(() => {
    const resCost = calculateStayPrice(
      roomType,
      reservation.checkIn,
      reservation.checkOut,
      dailyRates,
    ).total;
    return resolveReservationFinance(reservation, resCost);
  }, [reservation, roomType, dailyRates]);

  useEffect(() => {
    setPaymentStatus(resolvedFinance.paymentStatus);
    setPaidAmount(resolvedFinance.paidAmount);
    setPaymentMethod(resolvedFinance.paymentMethod);
    setPaidAt(resolvedFinance.paidAt);
    setInvoice(resolvedFinance.invoice);
    setBuyerName(resolvedFinance.invoice?.buyerName ?? reservation.guestName);
    setBuyerNip(resolvedFinance.invoice?.buyerNip ?? '');
    setBuyerAddress(resolvedFinance.invoice?.buyerAddress ?? '');
    setVatRate(resolvedFinance.invoice?.vatRate ?? 8);
  }, [resolvedFinance, reservation.guestName]);

  const isPaymentDirty =
    paymentStatus !== resolvedFinance.paymentStatus ||
    Math.max(0, Math.min(totalCost, paidAmount)) !== resolvedFinance.paidAmount ||
    (paymentMethod ?? null) !== (resolvedFinance.paymentMethod ?? null) ||
    paidAt !== resolvedFinance.paidAt;

  const markDirty = () => {
    if (saveState !== 'idle') {
      setSaveState('idle');
    }
    if (saveError) {
      setSaveError(null);
    }
  };

  const remainingAmount = Math.max(0, totalCost - paidAmount);
  const vatBreakdown = useMemo(
    () => calculateVatBreakdown(totalCost, vatRate),
    [totalCost, vatRate],
  );

  const handleStatusChange = (nextStatus: PaymentStatus) => {
    setPaymentStatus(nextStatus);
    markDirty();
    if (nextStatus === 'paid') {
      setPaidAmount(totalCost);
      if (!paymentMethod) setPaymentMethod('transfer');
      if (!paidAt) setPaidAt(todayIso());
    } else if (nextStatus === 'unpaid') {
      setPaidAmount(0);
      setPaymentMethod(null);
      setPaidAt('');
    } else if (nextStatus === 'partial') {
      if (paidAmount <= 0 || paidAmount >= totalCost) {
        setPaidAmount(Math.round(totalCost * 0.3));
      }
      if (!paymentMethod) setPaymentMethod('transfer');
      if (!paidAt) setPaidAt(todayIso());
    }
  };

  const persistFinance = async (nextFinance: ReservationFinance) => {
    setSaveState('saving');
    setSaveError(null);
    const result = await onSaveFinance(reservation.id, nextFinance);
    if (result && !result.ok) {
      setSaveState('error');
      setSaveError(result.error ?? 'Nie udało się zapisać zmian w bazie.');
      return;
    }
    setSaveState('saved');
  };

  const handleSavePayment = () => {
    void persistFinance({
      paymentStatus,
      paidAmount: Math.max(0, Math.min(totalCost, paidAmount)),
      paymentMethod,
      paidAt,
      invoice,
    });
  };

  const handleIssueInvoice = () => {
    if (!buyerName.trim()) return;
    const issuedAt = todayIso();
    const number = generateNextInvoiceNumber(allReservations, issuedAt);
    const createdInvoice: InvoiceRecord = {
      number,
      issuedAt,
      buyerName: buyerName.trim(),
      buyerNip: buyerNip.trim(),
      buyerAddress: buyerAddress.trim(),
      vatRate,
      netAmount: vatBreakdown.netAmount,
      vatAmount: vatBreakdown.vatAmount,
      grossAmount: vatBreakdown.grossAmount,
    };
    setInvoice(createdInvoice);
    void persistFinance({
      paymentStatus,
      paidAmount: Math.max(0, Math.min(totalCost, paidAmount)),
      paymentMethod,
      paidAt,
      invoice: createdInvoice,
    });
  };

  const handleCancelInvoice = () => {
    setInvoice(null);
    void persistFinance({
      paymentStatus,
      paidAmount: Math.max(0, Math.min(totalCost, paidAmount)),
      paymentMethod,
      paidAt,
      invoice: null,
    });
  };

  return (
    <div className="flex-1 overflow-y-auto bg-stone-50/60">
      <div className="mx-auto max-w-5xl space-y-5 px-4 py-5 sm:px-6">
        {/* Górny pasek nawigacji i akcji */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 shadow-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 transition hover:bg-stone-50 hover:text-stone-950"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {backLabel}
            </button>

            <div className="h-4 w-px bg-stone-200" />

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base font-bold text-stone-900">Finanse pobytu</h1>
                <span
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${PAYMENT_STATUS_BADGE[paymentStatus]}`}
                >
                  {PAYMENT_STATUS_LABEL[paymentStatus]}
                </span>
              </div>
              <p className="text-[11px] text-stone-500 tabular-nums">
                {reservation.guestName} · {formatDatePl(reservation.checkIn)} –{' '}
                {formatDatePl(reservation.checkOut)} · {formatNightsPl(nights)}
                {roomType ? ` · ${roomType.name}` : ''}
              </p>
            </div>
          </div>

          {onOpenReservation && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenReservation(reservation)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 transition hover:bg-stone-50"
              >
                <CalendarDays className="h-3.5 w-3.5 text-emerald-700" />
                Szczegóły rezerwacji
              </button>
            </div>
          )}
        </div>

        {/* Dwukolumnowy układ finansów */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Lewa kolumna: rozliczenie płatności i faktura VAT */}
          <div className="space-y-5 lg:col-span-2">
            {/* Sekcja 1: Status i metoda płatności */}
            <section className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-emerald-700" />
                  <h2 className="text-sm font-semibold text-stone-900">
                    Rozliczenie płatności
                  </h2>
                </div>
                {saveState === 'saved' && !isPaymentDirty && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <Check className="h-3.5 w-3.5" />
                    Zapisano
                  </span>
                )}
              </div>

              <div>
                <div className="mb-1.5 text-xs font-medium text-stone-700">
                  Status płatności
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {PAYMENT_STATUSES.map((st) => {
                    const active = paymentStatus === st;
                    const activeClass =
                      st === 'paid'
                        ? 'border-emerald-700 bg-emerald-700 text-white'
                        : st === 'partial'
                          ? 'border-amber-500 bg-amber-50 text-amber-900'
                          : 'border-rose-500 bg-rose-50 text-rose-900';

                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleStatusChange(st)}
                        className={`h-9 rounded-lg border text-xs font-medium transition ${
                          active
                            ? activeClass
                            : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                        }`}
                      >
                        {PAYMENT_STATUS_LABEL[st]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {paymentStatus !== 'unpaid' && (
                <>
                  <div>
                    <div className="mb-1.5 text-xs font-medium text-stone-700">
                      Czym opłacony
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {PAYMENT_METHODS.map((method) => {
                        const active = paymentMethod === method;
                        return (
                          <button
                            key={method}
                            type="button"
                            onClick={() => {
                              setPaymentMethod(method);
                              markDirty();
                            }}
                            className={`h-9 rounded-lg border text-xs font-medium transition ${
                              active
                                ? 'border-stone-900 bg-stone-900 text-white'
                                : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                            }`}
                          >
                            {PAYMENT_METHOD_LABEL[method]}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="fin-paid-amount"
                        className="mb-1 block text-xs font-medium text-stone-700"
                      >
                        Wpłacono (zł)
                      </label>
                      <input
                        id="fin-paid-amount"
                        type="number"
                        min={0}
                        max={totalCost}
                        value={paidAmount}
                        onChange={(e) => {
                          const val = Math.max(0, Number(e.target.value) || 0);
                          setPaidAmount(val);
                          markDirty();
                          if (val >= totalCost && totalCost > 0) {
                            setPaymentStatus('paid');
                          } else if (val > 0) {
                            setPaymentStatus('partial');
                          } else {
                            setPaymentStatus('unpaid');
                          }
                        }}
                        className="h-9 w-full rounded-lg border border-stone-300 px-3 text-sm text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="fin-paid-at"
                        className="mb-1 block text-xs font-medium text-stone-700"
                      >
                        Data wpłaty
                      </label>
                      <input
                        id="fin-paid-at"
                        type="date"
                        value={paidAt}
                        onChange={(e) => {
                          setPaidAt(e.target.value);
                          markDirty();
                        }}
                        className="h-9 w-full rounded-lg border border-stone-300 px-3 text-xs text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4">
                <div className="min-h-5 text-xs">
                  {saveState === 'error' && saveError ? (
                    <span className="inline-flex items-center gap-1.5 font-medium text-rose-700">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      {saveError}
                    </span>
                  ) : saveState === 'saved' && !isPaymentDirty ? (
                    <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                      <Check className="h-3.5 w-3.5 shrink-0" />
                      Płatność została zapisana w bazie
                    </span>
                  ) : isPaymentDirty ? (
                    <span className="font-medium text-amber-700">
                      Masz niezapisane zmiany
                    </span>
                  ) : null}
                </div>

                <button
                  type="button"
                  onClick={handleSavePayment}
                  disabled={saveState === 'saving'}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saveState === 'saving' ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Zapisywanie...
                    </>
                  ) : (
                    'Zapisz płatność'
                  )}
                </button>
              </div>
            </section>

            {/* Sekcja 2: Faktura VAT */}
            <section className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 shadow-xs">
              <div className="flex items-center gap-2 border-b border-stone-100 pb-3">
                <ReceiptText className="h-4 w-4 text-emerald-700" />
                <h2 className="text-sm font-semibold text-stone-900">Faktura VAT</h2>
              </div>

              {invoice ? (
                <div className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/50 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FileCheck2 className="h-4 w-4 text-emerald-700" />
                      <div>
                        <div className="text-sm font-semibold text-stone-900 tabular-nums">
                          {invoice.number}
                        </div>
                        <div className="text-[11px] text-stone-500 tabular-nums">
                          Wystawiona: {formatDatePl(invoice.issuedAt)}
                        </div>
                      </div>
                    </div>
                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                      Wystawiona
                    </span>
                  </div>

                  <div className="space-y-0.5 border-t border-emerald-200/70 pt-2.5 text-xs text-stone-700">
                    <div className="font-medium text-stone-900">{invoice.buyerName}</div>
                    {invoice.buyerNip && (
                      <div className="tabular-nums text-stone-500">
                        NIP: {invoice.buyerNip}
                      </div>
                    )}
                    {invoice.buyerAddress && (
                      <div className="text-stone-500">{invoice.buyerAddress}</div>
                    )}
                  </div>

                  <div className="space-y-1 border-t border-emerald-200/70 pt-2.5 text-xs tabular-nums">
                    <div className="flex justify-between text-stone-600">
                      <span>Netto:</span>
                      <span>{formatAmountExactPl(invoice.netAmount)}</span>
                    </div>
                    <div className="flex justify-between text-stone-600">
                      <span>VAT ({invoice.vatRate}%):</span>
                      <span>{formatAmountExactPl(invoice.vatAmount)}</span>
                    </div>
                    <div className="flex justify-between font-semibold text-stone-900">
                      <span>Brutto:</span>
                      <span>{formatAmountExactPl(invoice.grossAmount)}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleCancelInvoice}
                      className="text-xs font-medium text-stone-500 transition hover:text-red-700"
                    >
                      Wycofaj fakturę
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        printInvoiceDocument(
                          invoice,
                          reservation,
                          roomType,
                          nights,
                          paymentMethod,
                        )
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-stone-900 px-3.5 text-xs font-medium text-white transition hover:bg-stone-800"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Drukuj / PDF
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label
                      htmlFor="inv-buyer-name"
                      className="mb-1 block text-xs font-medium text-stone-700"
                    >
                      Nabywca (imię i nazwisko / firma) *
                    </label>
                    <input
                      id="inv-buyer-name"
                      type="text"
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      placeholder="np. Jan Kowalski lub Firma Sp. z o.o."
                      className="h-9 w-full rounded-lg border border-stone-300 px-3 text-xs text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="inv-nip"
                        className="mb-1 block text-xs font-medium text-stone-700"
                      >
                        NIP (opcjonalnie)
                      </label>
                      <input
                        id="inv-nip"
                        type="text"
                        value={buyerNip}
                        onChange={(e) => setBuyerNip(e.target.value)}
                        placeholder="123-456-78-90"
                        className="h-9 w-full rounded-lg border border-stone-300 px-3 text-xs text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                      />
                    </div>

                    <div>
                      <div className="mb-1 text-xs font-medium text-stone-700">
                        Stawka VAT
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {VAT_RATES.map((rate) => (
                          <button
                            key={rate}
                            type="button"
                            onClick={() => setVatRate(rate)}
                            className={`h-9 rounded-lg border text-xs font-medium tabular-nums transition ${
                              vatRate === rate
                                ? 'border-stone-900 bg-stone-900 text-white'
                                : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                            }`}
                          >
                            {rate === 0 ? 'zw.' : `${rate}%`}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="inv-address"
                      className="mb-1 block text-xs font-medium text-stone-700"
                    >
                      Adres nabywcy (opcjonalnie)
                    </label>
                    <input
                      id="inv-address"
                      type="text"
                      value={buyerAddress}
                      onChange={(e) => setBuyerAddress(e.target.value)}
                      placeholder="ul. Przykładowa 5, 00-001 Warszawa"
                      className="h-9 w-full rounded-lg border border-stone-300 px-3 text-xs text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                    />
                  </div>

                  <div className="rounded-lg border border-stone-200 bg-stone-50/70 px-3 py-2.5 text-xs tabular-nums">
                    <div className="flex justify-between text-stone-500">
                      <span>Netto:</span>
                      <span>{formatAmountExactPl(vatBreakdown.netAmount)}</span>
                    </div>
                    <div className="mt-0.5 flex justify-between text-stone-500">
                      <span>VAT ({vatRate}%):</span>
                      <span>{formatAmountExactPl(vatBreakdown.vatAmount)}</span>
                    </div>
                    <div className="mt-1.5 flex justify-between border-t border-stone-200 pt-1.5 font-semibold text-stone-900">
                      <span>Brutto do zafakturowania:</span>
                      <span>{formatAmountExactPl(vatBreakdown.grossAmount)}</span>
                    </div>
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      disabled={!buyerName.trim()}
                      onClick={handleIssueInvoice}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-xs font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-stone-300"
                    >
                      <ReceiptText className="h-4 w-4" />
                      Wystaw fakturę
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Prawa kolumna: podsumowanie kwot i pobytu */}
          <div className="space-y-4">
            <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500">
                <CalendarDays className="h-3.5 w-3.5 text-emerald-700" />
                Podsumowanie kwot
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between text-stone-600">
                  <span>Wartość ({formatNightsPl(nights)})</span>
                  <span className="font-semibold text-stone-900 tabular-nums">
                    {formatCurrencyPl(totalCost)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-stone-600">
                  <span>Wpłacono</span>
                  <span className="font-semibold text-emerald-700 tabular-nums">
                    {formatCurrencyPl(paidAmount)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-stone-100 pt-2 text-stone-700">
                  <span className="font-medium">Do zapłaty</span>
                  <span
                    className={`text-sm font-bold tabular-nums ${
                      remainingAmount > 0 ? 'text-rose-700' : 'text-stone-950'
                    }`}
                  >
                    {formatCurrencyPl(remainingAmount)}
                  </span>
                </div>
              </div>

              <div className="mt-4 space-y-1.5 border-t border-stone-100 pt-3 text-xs text-stone-600">
                <div className="flex items-center justify-between">
                  <span>Status płatności</span>
                  <span className="font-medium text-stone-900">
                    {PAYMENT_STATUS_LABEL[paymentStatus]}
                  </span>
                </div>
                {paymentMethod && (
                  <div className="flex items-center justify-between">
                    <span>Metoda płatności</span>
                    <span className="font-medium text-stone-900">
                      {PAYMENT_METHOD_LABEL[paymentMethod]}
                    </span>
                  </div>
                )}
                {paidAt && (
                  <div className="flex items-center justify-between">
                    <span>Data wpłaty</span>
                    <span className="font-medium text-stone-900 tabular-nums">
                      {formatDatePl(paidAt)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
