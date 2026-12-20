import {
  AlertCircle,
  ArrowUpRight,
  BedDouble,
  CheckCircle2,
  CreditCard,
  Download,
  Search,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
  RESERVATION_SOURCE_LABELS,
  type DailyRatesMap,
  type PaymentStatus,
  type Reservation,
  type RoomBlock,
  type RoomType,
  type Unit,
} from '../types/schedule';
import {
  formatDatePl,
  formatNightsPl,
  getFirstOfMonthIso,
  todayIso,
} from '../utils/dateUtils';
import { formatAmountExactPl } from '../utils/finance';
import {
  buildFinanceCsv,
  buildFinanceDashboardData,
  resolvePeriodRange,
  type FinancePeriodPreset,
  type FinanceReservationRow,
} from '../utils/financeDashboard';
import { normalizeSearchText } from '../utils/guestSearch';
import { MonthYearPicker } from './MonthYearPicker';

interface FinanceDashboardViewProps {
  reservations: Reservation[];
  roomTypes: RoomType[];
  units: Unit[];
  dailyRates?: DailyRatesMap;
  roomBlocks?: RoomBlock[];
  onOpenReservationFinance: (reservation: Reservation) => void;
  onOpenReservationDetail?: (reservation: Reservation) => void;
}

const PERIOD_PRESETS: Array<{ id: Exclude<FinancePeriodPreset, 'custom_month'>; label: string }> = [
  { id: 'current_month', label: 'Bieżący miesiąc' },
  { id: 'prev_month', label: 'Poprzedni miesiąc' },
  { id: 'current_year', label: 'Bieżący rok' },
  { id: 'all_time', label: 'Wszystkie' },
];

const PAYMENT_STATUS_BADGE: Record<PaymentStatus, string> = {
  paid: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  partial: 'border-amber-200 bg-amber-50 text-amber-800',
  unpaid: 'border-rose-200 bg-rose-50 text-rose-800',
};

type PaymentFilter = 'all' | PaymentStatus;

export function FinanceDashboardView({
  reservations,
  roomTypes,
  units,
  dailyRates,
  roomBlocks = [],
  onOpenReservationFinance,
  onOpenReservationDetail,
}: FinanceDashboardViewProps) {
  const [preset, setPreset] = useState<FinancePeriodPreset>('current_month');
  const [customMonthIso, setCustomMonthIso] = useState<string>(() => todayIso().slice(0, 7) + '-01');
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const range = useMemo(
    () => resolvePeriodRange(preset, todayIso(), customMonthIso),
    [preset, customMonthIso],
  );

  const dashboard = useMemo(
    () =>
      buildFinanceDashboardData({
        reservations,
        roomTypes,
        units,
        dailyRates,
        roomBlocks,
        range,
      }),
    [reservations, roomTypes, units, dailyRates, roomBlocks, range],
  );

  const filteredRows = useMemo(() => {
    const q = normalizeSearchText(searchQuery);
    return dashboard.rows.filter((row) => {
      if (paymentFilter !== 'all' && row.paymentStatus !== paymentFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = normalizeSearchText(
        `${row.reservation.guestName} ${row.roomTypeName} ${row.unitLabel ?? ''} ${RESERVATION_SOURCE_LABELS[row.reservation.source]}`,
      );
      return haystack.includes(q);
    });
  }, [dashboard.rows, paymentFilter, searchQuery]);

  const handleExportCsv = () => {
    const csv = buildFinanceCsv(filteredRows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = range.label.toLowerCase().replace(/\s+/g, '-');
    a.download = `finanse-${slug}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const maxTrendValue = useMemo(
    () => Math.max(1, ...dashboard.monthlyTrend.map((m) => m.totalValue)),
    [dashboard.monthlyTrend],
  );

  const { kpi } = dashboard;

  return (
    <div className="schedule-scroll flex-1 overflow-auto bg-stone-50/70 pb-24 sm:pb-8">
      <div className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6">
        {/* Nagłówek i filtry okresu */}
        <div className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-stone-900">
              Dashboard finansowy
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              Okres: <strong className="font-medium text-stone-800">{range.label}</strong>
              {range.startIso && (
                <span className="ml-1.5 text-stone-400">
                  (rozliczenie proporcjonalne wg nocy w okresie)
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap items-center rounded-lg border border-stone-200 bg-stone-50 p-0.5">
              {PERIOD_PRESETS.map((item) => {
                const active = preset === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPreset(item.id)}
                    className={`h-8 rounded-md px-2.5 text-xs font-medium transition ${
                      active
                        ? 'bg-white text-emerald-800 shadow-xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <MonthYearPicker
              activeDateIso={range.startIso ?? customMonthIso}
              onSelectMonthYear={(year, monthIndex) => {
                setCustomMonthIso(getFirstOfMonthIso(year, monthIndex));
                setPreset('custom_month');
              }}
            />

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredRows.length === 0}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              Eksportuj CSV
            </button>
          </div>
        </div>

        {/* Karty KPI */}
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
          {/* Wartość rezerwacji */}
          <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-stone-500">
              <span>Wartość rezerwacji</span>
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-50 text-emerald-700">
                <Wallet className="h-3.5 w-3.5" />
              </span>
            </div>
            <div className="mt-2 text-2xl font-bold tracking-tight text-stone-900 tabular-nums">
              {formatAmountExactPl(kpi.totalValueGross)}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-stone-500 tabular-nums">
              <span>Netto (8% VAT): {formatAmountExactPl(kpi.netAmount)}</span>
              <span className="text-stone-300">·</span>
              <span>{kpi.reservationsCount} rez.</span>
            </div>
          </div>

          {/* Wpłacono */}
          <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-stone-500">
              <span>Wpłacono</span>
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
              </span>
            </div>
            <div className="mt-2 text-2xl font-bold tracking-tight text-emerald-700 tabular-nums">
              {formatAmountExactPl(kpi.paidAmount)}
            </div>
            <div className="mt-2">
              <div className="flex items-center justify-between text-[11px] text-stone-500 tabular-nums">
                <span>Ściągalność: {kpi.collectionRatePercent}%</span>
                <span>{kpi.paidCount} opłac.</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all"
                  style={{ width: `${kpi.collectionRatePercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* Do zapłaty */}
          <button
            type="button"
            onClick={() =>
              setPaymentFilter((prev) => (prev === 'unpaid' ? 'all' : 'unpaid'))
            }
            className="rounded-xl border border-stone-200 bg-white p-4 text-left shadow-xs transition hover:border-amber-300 hover:bg-amber-50/20"
          >
            <div className="flex items-center justify-between text-xs font-medium text-stone-500">
              <span>Do zapłaty (saldo)</span>
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-rose-50 text-rose-700">
                <AlertCircle className="h-3.5 w-3.5" />
              </span>
            </div>
            <div
              className={`mt-2 text-2xl font-bold tracking-tight tabular-nums ${
                kpi.outstandingAmount > 0 ? 'text-rose-700' : 'text-stone-900'
              }`}
            >
              {formatAmountExactPl(kpi.outstandingAmount)}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-stone-500 tabular-nums">
              <span>{kpi.unpaidCount} nieopł.</span>
              <span className="text-stone-300">·</span>
              <span>{kpi.partialCount} częściowo</span>
            </div>
          </button>

          {/* ADR i RevPAR */}
          <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-medium text-stone-500">
              <span>ADR / RevPAR</span>
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-amber-50 text-amber-700">
                <TrendingUp className="h-3.5 w-3.5" />
              </span>
            </div>
            <div className="mt-2 flex items-baseline gap-2 tabular-nums">
              <span className="text-2xl font-bold tracking-tight text-stone-900">
                {formatAmountExactPl(kpi.adr)}
              </span>
              <span className="text-xs text-stone-400">/ noc</span>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-stone-500 tabular-nums">
              <span>{formatNightsPl(kpi.soldNights)}</span>
              {kpi.revpar !== null && (
                <>
                  <span className="text-stone-300">·</span>
                  <span>RevPAR: {formatAmountExactPl(kpi.revpar)}</span>
                </>
              )}
              {kpi.occupancyPercent !== null && (
                <>
                  <span className="text-stone-300">·</span>
                  <span>Obłożenie {kpi.occupancyPercent}%</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Wykres trendu + Rozkłady */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Trend 6 miesięcy */}
          <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs lg:col-span-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-stone-900">
                  Trend przychodów (6 miesięcy)
                </h3>
                <p className="text-[11px] text-stone-500">
                  Wartość rezerwacji vs. wpłaty w kolejnych miesiącach
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-stone-500">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-xs bg-stone-300" />
                  Wartość
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-xs bg-emerald-600" />
                  Wpłacono
                </span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-6 items-end gap-2.5 pt-2">
              {dashboard.monthlyTrend.map((point) => {
                const totalHeight = Math.max(
                  4,
                  Math.round((point.totalValue / maxTrendValue) * 128),
                );
                const paidHeight =
                  point.totalValue > 0
                    ? Math.round((point.paidAmount / maxTrendValue) * 128)
                    : 0;
                const isSelectedMonth = range.startIso === point.monthStartIso;

                return (
                  <button
                    key={point.monthStartIso}
                    type="button"
                    onClick={() => {
                      setCustomMonthIso(point.monthStartIso);
                      setPreset('custom_month');
                    }}
                    title={`${point.fullLabel}: wartość ${formatAmountExactPl(point.totalValue)}, wpłacono ${formatAmountExactPl(point.paidAmount)}`}
                    className={`group flex flex-col items-center rounded-lg p-1.5 transition ${
                      isSelectedMonth ? 'bg-emerald-50/70 ring-1 ring-emerald-200' : 'hover:bg-stone-50'
                    }`}
                  >
                    <span className="mb-1.5 text-[10px] font-medium text-stone-500 tabular-nums">
                      {point.totalValue > 0
                        ? `${Math.round(point.totalValue / 100) / 10}k`
                        : '0'}
                    </span>
                    <div className="relative flex h-32 w-full max-w-[36px] items-end justify-center">
                      <div
                        className="relative w-full overflow-hidden rounded-t-md bg-stone-200 transition-all"
                        style={{ height: `${point.totalValue > 0 ? totalHeight : 3}px` }}
                      >
                        <div
                          className="absolute inset-x-0 bottom-0 bg-emerald-600 transition-all"
                          style={{ height: `${paidHeight}px` }}
                        />
                      </div>
                    </div>
                    <span
                      className={`mt-2 text-[11px] font-medium tabular-nums ${
                        isSelectedMonth ? 'text-emerald-800' : 'text-stone-600'
                      }`}
                    >
                      {point.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Kanały i Metody płatności */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-6">
            {/* Kanały sprzedaży */}
            <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
              <h3 className="text-sm font-semibold text-stone-900">
                Kanały rezerwacji
              </h3>
              <p className="text-[11px] text-stone-500">
                Udział źródeł w przychodzie okresu
              </p>

              {dashboard.bySource.length === 0 ? (
                <p className="mt-6 text-xs text-stone-400">Brak danych w okresie.</p>
              ) : (
                <div className="mt-4 space-y-3">
                  {dashboard.bySource.map((item) => (
                    <div key={item.source}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-stone-800">
                          {item.label}{' '}
                          <span className="text-[11px] font-normal text-stone-400">
                            ({item.reservationsCount})
                          </span>
                        </span>
                        <span className="font-semibold text-stone-900 tabular-nums">
                          {formatAmountExactPl(item.revenue)}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-100">
                          <div
                            className="h-full rounded-full bg-amber-500"
                            style={{ width: `${item.sharePercent}%` }}
                          />
                        </div>
                        <span className="w-8 text-right text-[10px] text-stone-500 tabular-nums">
                          {item.sharePercent}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Metody płatności */}
            <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-stone-900">
                    Metody płatności
                  </h3>
                  <p className="text-[11px] text-stone-500">
                    Struktura wpłaconych środków
                  </p>
                </div>
                <CreditCard className="h-4 w-4 text-stone-400" />
              </div>

              {dashboard.byPaymentMethod.length === 0 ? (
                <p className="mt-6 text-xs text-stone-400">
                  Brak zarejestrowanych wpłat w okresie.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {dashboard.byPaymentMethod.map((item) => (
                    <div key={item.method}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-stone-800">
                          {item.label}{' '}
                          <span className="text-[11px] font-normal text-stone-400">
                            ({item.reservationsCount})
                          </span>
                        </span>
                        <span className="font-semibold text-stone-900 tabular-nums">
                          {formatAmountExactPl(item.amount)}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-100">
                          <div
                            className="h-full rounded-full bg-emerald-600"
                            style={{ width: `${item.sharePercent}%` }}
                          />
                        </div>
                        <span className="w-8 text-right text-[10px] text-stone-500 tabular-nums">
                          {item.sharePercent}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Wyniki wg typu pokoju */}
        {dashboard.byRoomType.length > 0 && (
          <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
            <div className="flex items-center gap-2">
              <BedDouble className="h-4 w-4 text-emerald-700" />
              <h3 className="text-sm font-semibold text-stone-900">
                Przychód wg typu pokoju
              </h3>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {dashboard.byRoomType.map((room) => (
                <div
                  key={room.roomTypeId}
                  className="rounded-lg border border-stone-200/80 bg-stone-50/60 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-stone-900">
                        {room.name}
                      </p>
                      <p className="text-[11px] text-stone-500 tabular-nums">
                        {room.reservationsCount} rez. · {formatNightsPl(room.soldNights)}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-bold text-stone-900 tabular-nums">
                      {formatAmountExactPl(room.revenue)}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-200">
                      <div
                        className="h-full rounded-full bg-emerald-700"
                        style={{ width: `${room.sharePercent}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-medium text-stone-500 tabular-nums">
                      {room.sharePercent}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tabela rezerwacji i płatności */}
        <div className="rounded-xl border border-stone-200 bg-white shadow-xs">
          <div className="flex flex-col gap-3 border-b border-stone-200 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-stone-900">
                Rezerwacje i rozliczenia ({filteredRows.length})
              </h3>
              <p className="text-[11px] text-stone-500">
                Kliknij wiersz lub przycisk Finanse, aby zarejestrować wpłatę lub wystawić fakturę.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-stone-200 bg-stone-50 p-0.5 text-xs">
                {(
                  [
                    { id: 'all', label: 'Wszystkie' },
                    { id: 'unpaid', label: 'Nieopłacone' },
                    { id: 'partial', label: 'Częściowo' },
                    { id: 'paid', label: 'Opłacone' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setPaymentFilter(f.id)}
                    className={`h-7 rounded-md px-2.5 font-medium transition ${
                      paymentFilter === f.id
                        ? 'bg-white text-emerald-800 shadow-xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Szukaj gościa lub pokoju..."
                  className="h-8 w-48 rounded-lg border border-stone-200 bg-white pr-7 pl-8 text-xs text-stone-900 placeholder:text-stone-400 focus:border-emerald-600 focus:outline-none sm:w-56"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Wyczyść wyszukiwanie"
                    className="absolute top-1/2 right-2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {filteredRows.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-stone-800">
                Brak rezerwacji spełniających wybrane kryteria
              </p>
              <p className="mt-1 text-xs text-stone-500">
                Zmień filtr okresu, status płatności lub frazę wyszukiwania.
              </p>
            </div>
          ) : (
            <>
              {/* Desktop tabela */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 bg-stone-50/80 text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                      <th className="px-4 py-2.5">Gość / Termin</th>
                      <th className="px-4 py-2.5">Pokój</th>
                      <th className="px-4 py-2.5">Źródło</th>
                      <th className="px-4 py-2.5 text-right">Wartość</th>
                      <th className="px-4 py-2.5 text-right">Wpłacono</th>
                      <th className="px-4 py-2.5 text-right">Do zapłaty</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5 text-right">Akcja</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {filteredRows.map((row) => (
                      <ReservationFinanceTableRow
                        key={row.reservation.id}
                        row={row}
                        onOpenFinance={onOpenReservationFinance}
                        onOpenDetail={onOpenReservationDetail}
                      />
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile karty */}
              <div className="divide-y divide-stone-100 md:hidden">
                {filteredRows.map((row) => (
                  <div
                    key={row.reservation.id}
                    className="flex flex-col gap-2.5 p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-stone-900">
                          {row.reservation.guestName}
                        </p>
                        <p className="text-xs text-stone-500 tabular-nums">
                          {formatDatePl(row.reservation.checkIn)} –{' '}
                          {formatDatePl(row.reservation.checkOut)} ·{' '}
                          {formatNightsPl(row.fullNights)}
                        </p>
                        <p className="mt-0.5 text-xs text-stone-600">
                          {row.roomTypeName}
                          {row.unitLabel ? ` (${row.unitLabel})` : ''} ·{' '}
                          {RESERVATION_SOURCE_LABELS[row.reservation.source]}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                          PAYMENT_STATUS_BADGE[row.paymentStatus]
                        }`}
                      >
                        {PAYMENT_STATUS_LABEL[row.paymentStatus]}
                      </span>
                    </div>

                    <div className="flex items-center justify-between rounded-lg bg-stone-50 px-3 py-2 text-xs tabular-nums">
                      <div>
                        <span className="text-stone-500">Wartość: </span>
                        <strong className="text-stone-900">
                          {formatAmountExactPl(row.fullTotal)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-stone-500">Do zapłaty: </span>
                        <strong
                          className={
                            row.remainingAmount > 0 ? 'text-rose-700' : 'text-emerald-700'
                          }
                        >
                          {formatAmountExactPl(row.remainingAmount)}
                        </strong>
                      </div>
                    </div>

                    <div className="flex justify-end gap-2">
                      {onOpenReservationDetail && (
                        <button
                          type="button"
                          onClick={() => onOpenReservationDetail(row.reservation)}
                          className="inline-flex h-8 items-center rounded-lg border border-stone-200 px-3 text-xs font-medium text-stone-700 hover:bg-stone-50"
                        >
                          Rezerwacja
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenReservationFinance(row.reservation)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-700 px-3 text-xs font-medium text-white hover:bg-emerald-800"
                      >
                        Finanse
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ReservationFinanceTableRow({
  row,
  onOpenFinance,
  onOpenDetail,
}: {
  row: FinanceReservationRow;
  onOpenFinance: (reservation: Reservation) => void;
  onOpenDetail?: (reservation: Reservation) => void;
}) {
  const { reservation } = row;
  const isProrated = row.periodNights !== row.fullNights;

  return (
    <tr className="transition hover:bg-stone-50/70">
      <td className="px-4 py-3">
        <button
          type="button"
          onClick={() =>
            onOpenDetail ? onOpenDetail(reservation) : onOpenFinance(reservation)
          }
          className="text-left font-semibold text-stone-900 hover:text-emerald-800 hover:underline"
        >
          {reservation.guestName}
        </button>
        <div className="mt-0.5 text-[11px] text-stone-500 tabular-nums">
          {formatDatePl(reservation.checkIn)} – {formatDatePl(reservation.checkOut)}{' '}
          · {formatNightsPl(row.fullNights)}
          {isProrated && (
            <span className="ml-1 text-amber-700">
              ({row.periodNights} w okresie)
            </span>
          )}
        </div>
      </td>
      <td className="px-4 py-3 text-stone-700">
        <div className="font-medium text-stone-800">{row.roomTypeName}</div>
        {row.unitLabel && (
          <div className="text-[11px] text-stone-400">Jedn. {row.unitLabel}</div>
        )}
      </td>
      <td className="px-4 py-3 text-stone-600">
        {RESERVATION_SOURCE_LABELS[reservation.source]}
      </td>
      <td className="px-4 py-3 text-right font-medium text-stone-900 tabular-nums">
        <div>{formatAmountExactPl(row.fullTotal)}</div>
        {isProrated && (
          <div className="text-[11px] font-normal text-stone-400">
            okres: {formatAmountExactPl(row.periodTotal)}
          </div>
        )}
      </td>
      <td className="px-4 py-3 text-right tabular-nums">
        <div className="font-medium text-emerald-700">
          {formatAmountExactPl(row.paidAmount)}
        </div>
        {row.paymentMethod && (
          <div className="text-[11px] text-stone-400">
            {PAYMENT_METHOD_LABEL[row.paymentMethod]}
          </div>
        )}
      </td>
      <td
        className={`px-4 py-3 text-right font-semibold tabular-nums ${
          row.remainingAmount > 0 ? 'text-rose-700' : 'text-stone-400'
        }`}
      >
        {formatAmountExactPl(row.remainingAmount)}
      </td>
      <td className="px-4 py-3">
        <span
          className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${
            PAYMENT_STATUS_BADGE[row.paymentStatus]
          }`}
        >
          {PAYMENT_STATUS_LABEL[row.paymentStatus]}
        </span>
      </td>
      <td className="px-4 py-3 text-right">
        <button
          type="button"
          onClick={() => onOpenFinance(reservation)}
          className="inline-flex h-7 items-center gap-1 rounded-md border border-stone-200 bg-white px-2.5 text-[11px] font-medium text-stone-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
        >
          Finanse
          <ArrowUpRight className="h-3 w-3" />
        </button>
      </td>
    </tr>
  );
}
