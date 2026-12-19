import type {
  Reservation,
  ReservationFinance,
} from '../types/schedule';

/**
 * Zwraca dane finansowe rezerwacji — jeśli nie zostały jeszcze ręcznie zapisane,
 * wylicza spójny stan domyślny na podstawie statusu rezerwacji.
 */
export function resolveReservationFinance(
  reservation: Reservation,
  totalCost: number,
): ReservationFinance {
  if (reservation.finance) {
    return reservation.finance;
  }

  switch (reservation.status) {
    case 'checked_in':
      return {
        paymentStatus: 'paid',
        paidAmount: totalCost,
        paymentMethod: 'card',
        paidAt: reservation.checkIn,
        invoice: null,
      };
    case 'confirmed':
      return {
        paymentStatus: 'paid',
        paidAmount: totalCost,
        paymentMethod: 'transfer',
        paidAt: reservation.checkIn,
        invoice: null,
      };
    case 'deposit':
      return {
        paymentStatus: 'partial',
        paidAmount: Math.round(totalCost * 0.3),
        paymentMethod: 'transfer',
        paidAt: reservation.checkIn,
        invoice: null,
      };
    case 'pending':
    default:
      return {
        paymentStatus: 'unpaid',
        paidAmount: 0,
        paymentMethod: null,
        paidAt: '',
        invoice: null,
      };
  }
}

export interface VatBreakdown {
  netAmount: number;
  vatAmount: number;
  grossAmount: number;
}

/**
 * Wylicza kwotę netto i VAT z kwoty brutto dla zadanej stawki VAT (domyślnie 8% dla noclegów).
 */
export function calculateVatBreakdown(
  grossAmount: number,
  vatRate = 8,
): VatBreakdown {
  const gross = Math.max(0, Math.round(grossAmount * 100) / 100);
  if (vatRate <= 0) {
    return { netAmount: gross, vatAmount: 0, grossAmount: gross };
  }
  const netAmount = Math.round((gross / (1 + vatRate / 100)) * 100) / 100;
  const vatAmount = Math.round((gross - netAmount) * 100) / 100;
  return { netAmount, vatAmount, grossAmount: gross };
}

/**
 * Generuje kolejny numer faktury w formacie FV/RRRR/MM/NNN dla danego miesiąca.
 */
export function generateNextInvoiceNumber(
  allReservations: Reservation[],
  issueDateIso: string,
): string {
  const [year, month] = issueDateIso.split('-');
  const prefix = `FV/${year}/${month}/`;
  let maxSeq = 0;

  for (const res of allReservations) {
    const num = res.finance?.invoice?.number;
    if (num && num.startsWith(prefix)) {
      const seq = Number.parseInt(num.slice(prefix.length), 10);
      if (Number.isFinite(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }

  return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
}

export function formatAmountExactPl(amount: number): string {
  return `${amount.toLocaleString('pl-PL', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} zł`;
}
