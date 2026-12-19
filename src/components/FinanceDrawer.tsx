import {
  Check,
  CreditCard,
  FileCheck2,
  Printer,
  ReceiptText,
  X,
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

interface FinanceDrawerProps {
  reservation: Reservation | null;
  roomType: RoomType | undefined;
  dailyRates?: DailyRatesMap;
  allReservations: Reservation[];
  onClose: () => void;
  onSaveFinance: (reservationId: string, finance: ReservationFinance) => void;
}

const PAYMENT_STATUSES: PaymentStatus[] = ['unpaid', 'partial', 'paid'];
const PAYMENT_METHODS: PaymentMethod[] = ['transfer', 'card', 'blik', 'cash'];
const VAT_RATES = [8, 23, 0] as const;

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

export function FinanceDrawer({
  reservation,
  roomType,
  dailyRates,
  allReservations,
  onClose,
  onSaveFinance,
}: FinanceDrawerProps) {
  const isOpen = reservation !== null;
  const [lastRes, setLastRes] = useState<Reservation | null>(reservation);
  const activeRes = reservation ?? lastRes;

  const nights = activeRes ? Math.max(1, diffDays(activeRes.checkIn, activeRes.checkOut)) : 0;
  const totalCost = activeRes
    ? calculateStayPrice(roomType, activeRes.checkIn, activeRes.checkOut, dailyRates).total
    : 0;

  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('unpaid');
  const [paidAmount, setPaidAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null);
  const [paidAt, setPaidAt] = useState('');
  const [invoice, setInvoice] = useState<InvoiceRecord | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  // Pola formularza wystawiania faktury
  const [buyerName, setBuyerName] = useState('');
  const [buyerNip, setBuyerNip] = useState('');
  const [buyerAddress, setBuyerAddress] = useState('');
  const [vatRate, setVatRate] = useState<number>(8);

  useEffect(() => {
    if (!reservation) return;
    const resCost = calculateStayPrice(
      roomType,
      reservation.checkIn,
      reservation.checkOut,
      dailyRates,
    ).total;
    const resolved = resolveReservationFinance(reservation, resCost);

    setLastRes(reservation);
    setPaymentStatus(resolved.paymentStatus);
    setPaidAmount(resolved.paidAmount);
    setPaymentMethod(resolved.paymentMethod);
    setPaidAt(resolved.paidAt);
    setInvoice(resolved.invoice);
    setBuyerName(resolved.invoice?.buyerName ?? reservation.guestName);
    setBuyerNip(resolved.invoice?.buyerNip ?? '');
    setBuyerAddress(resolved.invoice?.buyerAddress ?? '');
    setVatRate(resolved.invoice?.vatRate ?? 8);
    setSavedNotice(false);
  }, [reservation, roomType, dailyRates]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const remainingAmount = Math.max(0, totalCost - paidAmount);
  const vatBreakdown = useMemo(
    () => calculateVatBreakdown(totalCost, vatRate),
    [totalCost, vatRate],
  );

  const handleStatusChange = (nextStatus: PaymentStatus) => {
    setPaymentStatus(nextStatus);
    setSavedNotice(false);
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

  const handleSavePayment = () => {
    if (!activeRes) return;
    onSaveFinance(activeRes.id, {
      paymentStatus,
      paidAmount: Math.max(0, Math.min(totalCost, paidAmount)),
      paymentMethod,
      paidAt,
      invoice,
    });
    setSavedNotice(true);
  };

  const handleIssueInvoice = () => {
    if (!activeRes || !buyerName.trim()) return;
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
    onSaveFinance(activeRes.id, {
      paymentStatus,
      paidAmount: Math.max(0, Math.min(totalCost, paidAmount)),
      paymentMethod,
      paidAt,
      invoice: createdInvoice,
    });
    setSavedNotice(true);
  };

  const handleCancelInvoice = () => {
    if (!activeRes) return;
    setInvoice(null);
    onSaveFinance(activeRes.id, {
      paymentStatus,
      paidAmount: Math.max(0, Math.min(totalCost, paidAmount)),
      paymentMethod,
      paidAt,
      invoice: null,
    });
  };

  return (
    <>
      <div
        onClick={onClose}
        aria-hidden="true"
        className={`fixed inset-0 z-40 bg-stone-950/30 transition-opacity duration-200 ease-out ${
          isOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      <div
        role="dialog"
        aria-modal={isOpen}
        aria-hidden={!isOpen}
        aria-labelledby="finance-drawer-title"
        inert={!isOpen || undefined}
        style={{
          transform: isOpen ? 'translate3d(0, 0, 0)' : 'translate3d(100%, 0, 0)',
          transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
          contain: 'layout paint style',
        }}
        className={`fixed top-0 right-0 z-50 flex h-dvh w-full max-w-sm flex-col border-l border-stone-200 bg-white shadow-[-8px_0_24px_-12px_rgba(28,25,23,0.2)] will-change-transform sm:w-96 lg:w-1/4 lg:min-w-[360px] lg:max-w-none ${
          isOpen ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        {/* Nagłówek */}
        <div className="flex shrink-0 items-center justify-between border-b border-stone-200 px-5 py-3.5">
          <div className="min-w-0">
            <h2
              id="finance-drawer-title"
              className="text-base font-semibold text-stone-900"
            >
              Finanse pobytu
            </h2>
            {activeRes && (
              <p className="mt-0.5 truncate text-xs text-stone-500 tabular-nums">
                {activeRes.guestName} · {formatDatePl(activeRes.checkIn)} –{' '}
                {formatDatePl(activeRes.checkOut)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Zamknij"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Treść panelu finansowego */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {/* Podsumowanie kwot */}
          <div className="grid grid-cols-3 divide-x divide-stone-200 rounded-lg border border-stone-200 bg-stone-50/70 tabular-nums">
            <div className="px-2.5 py-2">
              <div className="text-[10px] font-medium uppercase text-stone-400">
                Wartość
              </div>
              <div className="mt-0.5 text-xs font-semibold text-stone-900">
                {formatCurrencyPl(totalCost)}
              </div>
            </div>
            <div className="px-2.5 py-2">
              <div className="text-[10px] font-medium uppercase text-stone-400">
                Wpłacono
              </div>
              <div className="mt-0.5 text-xs font-semibold text-emerald-700">
                {formatCurrencyPl(paidAmount)}
              </div>
            </div>
            <div className="px-2.5 py-2">
              <div className="text-[10px] font-medium uppercase text-stone-400">
                Do zapłaty
              </div>
              <div
                className={`mt-0.5 text-xs font-semibold ${
                  remainingAmount > 0 ? 'text-rose-700' : 'text-stone-500'
                }`}
              >
                {formatCurrencyPl(remainingAmount)}
              </div>
            </div>
          </div>

          {/* Sekcja 1: Status i metoda płatności */}
          <section className="space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-500">
              <CreditCard className="h-3.5 w-3.5" />
              <span>Rozliczenie płatności</span>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-medium text-stone-700">
                Status płatności
              </div>
              <div className="grid grid-cols-3 gap-1.5">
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
                  <div className="grid grid-cols-2 gap-1.5">
                    {PAYMENT_METHODS.map((method) => {
                      const active = paymentMethod === method;
                      return (
                        <button
                          key={method}
                          type="button"
                          onClick={() => {
                            setPaymentMethod(method);
                            setSavedNotice(false);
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

                <div className="grid grid-cols-2 gap-2.5">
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
                        setSavedNotice(false);
                        if (val >= totalCost && totalCost > 0) {
                          setPaymentStatus('paid');
                        } else if (val > 0) {
                          setPaymentStatus('partial');
                        } else {
                          setPaymentStatus('unpaid');
                        }
                      }}
                      className="h-9 w-full rounded-lg border border-stone-300 px-2.5 text-sm text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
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
                        setSavedNotice(false);
                      }}
                      className="h-9 w-full rounded-lg border border-stone-300 px-2 text-xs text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="flex items-center justify-between pt-1">
              <div>
                {savedNotice && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                    <Check className="h-3.5 w-3.5" />
                    Zapisano rozliczenie
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleSavePayment}
                className="h-9 rounded-lg border border-stone-200 bg-white px-3.5 text-xs font-medium text-stone-800 transition hover:bg-stone-50"
              >
                Zapisz płatność
              </button>
            </div>
          </section>

          {/* Sekcja 2: Faktura VAT */}
          <section className="space-y-3 border-t border-stone-200 pt-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-500">
              <ReceiptText className="h-3.5 w-3.5" />
              <span>Faktura VAT</span>
            </div>

            {invoice ? (
              <div className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3.5">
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
                    onClick={() => {
                      if (activeRes) {
                        printInvoiceDocument(
                          invoice,
                          activeRes,
                          roomType,
                          nights,
                          paymentMethod,
                        );
                      }
                    }}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-stone-900 px-3 text-xs font-medium text-white transition hover:bg-stone-800"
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

                <div className="grid grid-cols-2 gap-2.5">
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
                      className="h-9 w-full rounded-lg border border-stone-300 px-2.5 text-xs text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
                    />
                  </div>

                  <div>
                    <div className="mb-1 text-xs font-medium text-stone-700">
                      Stawka VAT
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {VAT_RATES.map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => setVatRate(rate)}
                          className={`h-9 rounded-lg border text-[11px] font-medium tabular-nums transition ${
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

                <div className="rounded-lg border border-stone-200 bg-stone-50/70 px-3 py-2 text-xs tabular-nums">
                  <div className="flex justify-between text-stone-500">
                    <span>Netto:</span>
                    <span>{formatAmountExactPl(vatBreakdown.netAmount)}</span>
                  </div>
                  <div className="mt-0.5 flex justify-between text-stone-500">
                    <span>VAT ({vatRate}%):</span>
                    <span>{formatAmountExactPl(vatBreakdown.vatAmount)}</span>
                  </div>
                  <div className="mt-1 flex justify-between border-t border-stone-200 pt-1 font-semibold text-stone-900">
                    <span>Brutto do zafakturowania:</span>
                    <span>{formatAmountExactPl(vatBreakdown.grossAmount)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!buyerName.trim()}
                  onClick={handleIssueInvoice}
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 text-sm font-medium text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-stone-300"
                >
                  <ReceiptText className="h-4 w-4" />
                  Wystaw fakturę
                </button>
              </div>
            )}
          </section>
        </div>

        {/* Dolna belka */}
        <div className="flex shrink-0 items-center justify-end border-t border-stone-200 bg-stone-50/70 px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:py-3">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-lg border border-stone-200 bg-white px-4 text-sm font-medium text-stone-700 transition hover:bg-stone-50"
          >
            Zamknij
          </button>
        </div>
      </div>
    </>
  );
}
