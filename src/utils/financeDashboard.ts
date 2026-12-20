import {
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
  RESERVATION_SOURCE_LABELS,
  type DailyRatesMap,
  type PaymentMethod,
  type PaymentStatus,
  type Reservation,
  type ReservationSource,
  type RoomBlock,
  type RoomType,
  type Unit,
} from '../types/schedule';
import { rangesOverlap } from './collision';
import {
  addMonthsToFirstOfMonth,
  diffDays,
  formatMonthYear,
  getFirstOfMonthIso,
  getYearMonth,
  MONTH_NAMES_SHORT,
  todayIso,
} from './dateUtils';
import { calculateVatBreakdown, resolveReservationFinance } from './finance';
import { calculateStayPrice } from './pricing';

export type FinancePeriodPreset =
  | 'current_month'
  | 'prev_month'
  | 'current_year'
  | 'all_time'
  | 'custom_month';

export interface PeriodRange {
  preset: FinancePeriodPreset;
  startIso: string | null;
  endExclusiveIso: string | null;
  label: string;
}

export function resolvePeriodRange(
  preset: FinancePeriodPreset,
  referenceIso: string = todayIso(),
  customMonthIso?: string,
): PeriodRange {
  const { year, month } = getYearMonth(referenceIso);
  const currentMonthStart = getFirstOfMonthIso(year, month);

  switch (preset) {
    case 'current_month': {
      return {
        preset,
        startIso: currentMonthStart,
        endExclusiveIso: addMonthsToFirstOfMonth(currentMonthStart, 1),
        label: formatMonthYear(currentMonthStart),
      };
    }
    case 'prev_month': {
      const prevStart = addMonthsToFirstOfMonth(currentMonthStart, -1);
      return {
        preset,
        startIso: prevStart,
        endExclusiveIso: currentMonthStart,
        label: formatMonthYear(prevStart),
      };
    }
    case 'current_year': {
      return {
        preset,
        startIso: `${year}-01-01`,
        endExclusiveIso: `${year + 1}-01-01`,
        label: `Rok ${year}`,
      };
    }
    case 'custom_month': {
      const target = customMonthIso
        ? (() => {
            const ym = getYearMonth(customMonthIso);
            return getFirstOfMonthIso(ym.year, ym.month);
          })()
        : currentMonthStart;
      return {
        preset,
        startIso: target,
        endExclusiveIso: addMonthsToFirstOfMonth(target, 1),
        label: formatMonthYear(target),
      };
    }
    case 'all_time':
    default: {
      return {
        preset: 'all_time',
        startIso: null,
        endExclusiveIso: null,
        label: 'Wszystkie rezerwacje',
      };
    }
  }
}

export interface FinanceKpiSummary {
  totalValueGross: number;
  netAmount: number;
  vatAmount: number;
  paidAmount: number;
  outstandingAmount: number;
  collectionRatePercent: number;
  soldNights: number;
  availableRoomNights: number | null;
  occupancyPercent: number | null;
  adr: number;
  revpar: number | null;
  reservationsCount: number;
  unpaidCount: number;
  partialCount: number;
  paidCount: number;
}

export interface SourceBreakdownItem {
  source: ReservationSource;
  label: string;
  reservationsCount: number;
  revenue: number;
  sharePercent: number;
}

export interface PaymentMethodBreakdownItem {
  method: PaymentMethod | 'unspecified';
  label: string;
  reservationsCount: number;
  amount: number;
  sharePercent: number;
}

export interface RoomTypeBreakdownItem {
  roomTypeId: string;
  name: string;
  category: string;
  reservationsCount: number;
  soldNights: number;
  revenue: number;
  sharePercent: number;
}

export interface MonthlyTrendPoint {
  monthStartIso: string;
  shortLabel: string;
  fullLabel: string;
  totalValue: number;
  paidAmount: number;
  soldNights: number;
}

export interface FinanceReservationRow {
  reservation: Reservation;
  roomTypeName: string;
  unitLabel: string | null;
  fullNights: number;
  periodNights: number;
  fullTotal: number;
  periodTotal: number;
  paidAmount: number;
  remainingAmount: number;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod | null;
}

export interface FinanceDashboardData {
  kpi: FinanceKpiSummary;
  bySource: SourceBreakdownItem[];
  byPaymentMethod: PaymentMethodBreakdownItem[];
  byRoomType: RoomTypeBreakdownItem[];
  monthlyTrend: MonthlyTrendPoint[];
  rows: FinanceReservationRow[];
}

interface BuildFinanceDashboardInput {
  reservations: Reservation[];
  roomTypes: RoomType[];
  units: Unit[];
  dailyRates?: DailyRatesMap;
  roomBlocks?: RoomBlock[];
  range: PeriodRange;
  referenceIso?: string;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function countBlockedNightsInRange(
  blocks: RoomBlock[],
  activeUnits: Unit[],
  reservations: Reservation[],
  startIso: string,
  endExclusiveIso: string,
): number {
  if (blocks.length === 0 || activeUnits.length === 0) return 0;
  const activeUnitIds = new Set(activeUnits.map((u) => u.id));
  const seen = new Set<string>();

  for (const block of blocks) {
    if (!block.blockType) continue;
    if (!activeUnitIds.has(block.unitId)) continue;
    if (block.date < startIso || block.date >= endExclusiveIso) continue;
    const hasReservation = reservations.some(
      (res) =>
        res.unitId === block.unitId &&
        res.checkIn <= block.date &&
        block.date < res.checkOut,
    );
    if (hasReservation) continue;
    seen.add(`${block.unitId}::${block.date}`);
  }

  return seen.size;
}

export function buildFinanceDashboardData({
  reservations,
  roomTypes,
  units,
  dailyRates,
  roomBlocks = [],
  range,
  referenceIso = todayIso(),
}: BuildFinanceDashboardInput): FinanceDashboardData {
  const roomTypeMap = new Map<string, RoomType>();
  for (const rt of roomTypes) {
    roomTypeMap.set(rt.id, rt);
  }
  const unitMap = new Map<string, Unit>();
  for (const u of units) {
    unitMap.set(u.id, u);
  }

  let totalValueGross = 0;
  let paidAmount = 0;
  let soldNights = 0;
  let unpaidCount = 0;
  let partialCount = 0;
  let paidCount = 0;

  const sourceStats = new Map<
    ReservationSource,
    { count: number; revenue: number }
  >();
  const methodStats = new Map<
    PaymentMethod | 'unspecified',
    { count: number; amount: number }
  >();
  const roomStats = new Map<
    string,
    { name: string; category: string; count: number; nights: number; revenue: number }
  >();

  const rows: FinanceReservationRow[] = [];

  for (const res of reservations) {
    const roomType = roomTypeMap.get(res.roomTypeId);
    const fullStay = calculateStayPrice(roomType, res.checkIn, res.checkOut, dailyRates);
    const fullNights = fullStay.nights;
    const fullTotal = fullStay.total;
    const finance = resolveReservationFinance(res, fullTotal);

    let periodNights = fullNights;
    let periodTotal = fullTotal;
    let periodPaid = finance.paidAmount;

    if (range.startIso && range.endExclusiveIso) {
      if (!rangesOverlap(res.checkIn, res.checkOut, range.startIso, range.endExclusiveIso)) {
        continue;
      }
      const clampedStart = res.checkIn < range.startIso ? range.startIso : res.checkIn;
      const clampedEnd =
        res.checkOut > range.endExclusiveIso ? range.endExclusiveIso : res.checkOut;

      const periodStay = calculateStayPrice(roomType, clampedStart, clampedEnd, dailyRates);
      periodNights = periodStay.nights;
      periodTotal = periodStay.total;

      const ratio =
        fullTotal > 0
          ? periodTotal / fullTotal
          : fullNights > 0
            ? periodNights / fullNights
            : 0;
      periodPaid = roundMoney(finance.paidAmount * ratio);
    }

    const fullRemaining = Math.max(0, roundMoney(fullTotal - finance.paidAmount));
    const unit = res.unitId ? unitMap.get(res.unitId) : undefined;

    totalValueGross += periodTotal;
    paidAmount += periodPaid;
    soldNights += periodNights;

    if (finance.paymentStatus === 'unpaid') unpaidCount += 1;
    else if (finance.paymentStatus === 'partial') partialCount += 1;
    else paidCount += 1;

    const srcPrev = sourceStats.get(res.source) ?? { count: 0, revenue: 0 };
    srcPrev.count += 1;
    srcPrev.revenue += periodTotal;
    sourceStats.set(res.source, srcPrev);

    if (periodPaid > 0) {
      const methodKey: PaymentMethod | 'unspecified' =
        finance.paymentMethod ?? 'unspecified';
      const methodPrev = methodStats.get(methodKey) ?? { count: 0, amount: 0 };
      methodPrev.count += 1;
      methodPrev.amount += periodPaid;
      methodStats.set(methodKey, methodPrev);
    }

    const rtKey = res.roomTypeId;
    const rtPrev = roomStats.get(rtKey) ?? {
      name: roomType?.name ?? 'Nieznany pokój',
      category: roomType?.category ?? '',
      count: 0,
      nights: 0,
      revenue: 0,
    };
    rtPrev.count += 1;
    rtPrev.nights += periodNights;
    rtPrev.revenue += periodTotal;
    roomStats.set(rtKey, rtPrev);

    rows.push({
      reservation: res,
      roomTypeName: roomType?.name ?? 'Nieznany pokój',
      unitLabel: unit?.label ?? null,
      fullNights,
      periodNights,
      fullTotal: roundMoney(fullTotal),
      periodTotal: roundMoney(periodTotal),
      paidAmount: roundMoney(finance.paidAmount),
      remainingAmount: fullRemaining,
      paymentStatus: finance.paymentStatus,
      paymentMethod: finance.paymentMethod,
    });
  }

  rows.sort((a, b) => b.reservation.checkIn.localeCompare(a.reservation.checkIn));

  totalValueGross = roundMoney(totalValueGross);
  paidAmount = roundMoney(paidAmount);
  const outstandingAmount = Math.max(0, roundMoney(totalValueGross - paidAmount));
  const vat = calculateVatBreakdown(totalValueGross, 8);
  const collectionRatePercent =
    totalValueGross > 0
      ? Math.min(100, Math.round((paidAmount / totalValueGross) * 100))
      : 0;
  const adr = soldNights > 0 ? roundMoney(totalValueGross / soldNights) : 0;

  let availableRoomNights: number | null = null;
  let occupancyPercent: number | null = null;
  let revpar: number | null = null;

  if (range.startIso && range.endExclusiveIso) {
    const activeUnits = units.filter((u) => u.active);
    const periodDays = Math.max(0, diffDays(range.startIso, range.endExclusiveIso));
    const blockedNights = countBlockedNightsInRange(
      roomBlocks,
      activeUnits,
      reservations,
      range.startIso,
      range.endExclusiveIso,
    );
    availableRoomNights = Math.max(0, activeUnits.length * periodDays - blockedNights);
    occupancyPercent =
      availableRoomNights > 0
        ? Math.min(100, Math.round((soldNights / availableRoomNights) * 100))
        : 0;
    revpar =
      availableRoomNights > 0
        ? roundMoney(totalValueGross / availableRoomNights)
        : 0;
  }

  const bySource: SourceBreakdownItem[] = Array.from(sourceStats.entries())
    .map(([source, item]) => ({
      source,
      label: RESERVATION_SOURCE_LABELS[source],
      reservationsCount: item.count,
      revenue: roundMoney(item.revenue),
      sharePercent:
        totalValueGross > 0
          ? Math.round((item.revenue / totalValueGross) * 100)
          : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  const byPaymentMethod: PaymentMethodBreakdownItem[] = Array.from(
    methodStats.entries(),
  )
    .map(([method, item]) => ({
      method,
      label:
        method === 'unspecified'
          ? 'Do ustalenia'
          : PAYMENT_METHOD_LABEL[method],
      reservationsCount: item.count,
      amount: roundMoney(item.amount),
      sharePercent:
        paidAmount > 0 ? Math.round((item.amount / paidAmount) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const byRoomType: RoomTypeBreakdownItem[] = Array.from(roomStats.entries())
    .map(([roomTypeId, item]) => ({
      roomTypeId,
      name: item.name,
      category: item.category,
      reservationsCount: item.count,
      soldNights: item.nights,
      revenue: roundMoney(item.revenue),
      sharePercent:
        totalValueGross > 0
          ? Math.round((item.revenue / totalValueGross) * 100)
          : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  // Trend miesięczny (6 kolejnych miesięcy kończących się na miesiącu odniesienia lub wybranym)
  const anchorIso =
    range.preset === 'custom_month' && range.startIso
      ? range.startIso
      : range.preset === 'prev_month' && range.startIso
        ? range.startIso
        : referenceIso;
  const anchorYm = getYearMonth(anchorIso);
  const anchorFirst = getFirstOfMonthIso(anchorYm.year, anchorYm.month);

  const monthlyTrend: MonthlyTrendPoint[] = [];
  for (let offset = -5; offset <= 0; offset += 1) {
    const monthStart = addMonthsToFirstOfMonth(anchorFirst, offset);
    const monthEnd = addMonthsToFirstOfMonth(monthStart, 1);
    const { year, month } = getYearMonth(monthStart);

    let monthTotal = 0;
    let monthPaid = 0;
    let monthNights = 0;

    for (const res of reservations) {
      if (!rangesOverlap(res.checkIn, res.checkOut, monthStart, monthEnd)) {
        continue;
      }
      const roomType = roomTypeMap.get(res.roomTypeId);
      const fullStay = calculateStayPrice(roomType, res.checkIn, res.checkOut, dailyRates);
      const finance = resolveReservationFinance(res, fullStay.total);
      const clampedStart = res.checkIn < monthStart ? monthStart : res.checkIn;
      const clampedEnd = res.checkOut > monthEnd ? monthEnd : res.checkOut;
      const periodStay = calculateStayPrice(roomType, clampedStart, clampedEnd, dailyRates);

      const ratio =
        fullStay.total > 0
          ? periodStay.total / fullStay.total
          : fullStay.nights > 0
            ? periodStay.nights / fullStay.nights
            : 0;

      monthTotal += periodStay.total;
      monthPaid += finance.paidAmount * ratio;
      monthNights += periodStay.nights;
    }

    monthlyTrend.push({
      monthStartIso: monthStart,
      shortLabel: `${MONTH_NAMES_SHORT[month]} ${String(year).slice(2)}`,
      fullLabel: formatMonthYear(monthStart),
      totalValue: roundMoney(monthTotal),
      paidAmount: roundMoney(monthPaid),
      soldNights: monthNights,
    });
  }

  return {
    kpi: {
      totalValueGross,
      netAmount: vat.netAmount,
      vatAmount: vat.vatAmount,
      paidAmount,
      outstandingAmount,
      collectionRatePercent,
      soldNights,
      availableRoomNights,
      occupancyPercent,
      adr,
      revpar,
      reservationsCount: rows.length,
      unpaidCount,
      partialCount,
      paidCount,
    },
    bySource,
    byPaymentMethod,
    byRoomType,
    monthlyTrend,
    rows,
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(';') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildFinanceCsv(rows: FinanceReservationRow[]): string {
  const header = [
    'ID',
    'Gość',
    'Pokój',
    'Jednostka',
    'Źródło',
    'Zameldowanie',
    'Wymeldowanie',
    'Noce (okres)',
    'Noce (pobyt)',
    'Wartość w okresie (zł)',
    'Wartość całkowita (zł)',
    'Wpłacono (zł)',
    'Do zapłaty (zł)',
    'Status płatności',
    'Metoda płatności',
  ];

  const lines = [header.map(escapeCsvCell).join(';')];

  for (const row of rows) {
    const res = row.reservation;
    lines.push(
      [
        res.id,
        res.guestName,
        row.roomTypeName,
        row.unitLabel ?? '',
        RESERVATION_SOURCE_LABELS[res.source],
        res.checkIn,
        res.checkOut,
        row.periodNights,
        row.fullNights,
        row.periodTotal.toFixed(2).replace('.', ','),
        row.fullTotal.toFixed(2).replace('.', ','),
        row.paidAmount.toFixed(2).replace('.', ','),
        row.remainingAmount.toFixed(2).replace('.', ','),
        PAYMENT_STATUS_LABEL[row.paymentStatus],
        row.paymentMethod ? PAYMENT_METHOD_LABEL[row.paymentMethod] : '',
      ]
        .map(escapeCsvCell)
        .join(';'),
    );
  }

  return `\uFEFF${lines.join('\n')}`;
}
