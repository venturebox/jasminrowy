import type { DailyRatesMap, Room } from '../types/schedule';
import { addDays, diffDays } from './dateUtils';

export interface NightPriceInfo {
  price: number;
  isOverride: boolean;
  diffFromBase: number;
}

/**
 * Zwraca stawkę za konkretną noc `dateIso` w pokoju `room`
 * (uwzględniając ewentualne nadpisanie w `dailyRates`).
 */
export function getNightPrice(
  room: Room,
  dateIso: string,
  dailyRates?: DailyRatesMap,
): NightPriceInfo {
  const override = dailyRates?.[room.id]?.[dateIso];
  if (typeof override === 'number' && Number.isFinite(override) && override > 0) {
    return {
      price: override,
      isOverride: override !== room.pricePerNight,
      diffFromBase: override - room.pricePerNight,
    };
  }

  return {
    price: room.pricePerNight,
    isOverride: false,
    diffFromBase: 0,
  };
}

export interface StayPriceResult {
  total: number;
  nights: number;
  hasCustomRates: boolean;
}

/**
 * Sumuje ceny wszystkich nocy w przedziale [checkIn, checkOut) z uwzględnieniem stawek dziennych.
 */
export function calculateStayPrice(
  room: Room | undefined,
  checkIn: string,
  checkOut: string,
  dailyRates?: DailyRatesMap,
): StayPriceResult {
  if (!room || !checkIn || !checkOut) {
    return { total: 0, nights: 0, hasCustomRates: false };
  }

  const nights = diffDays(checkIn, checkOut);
  if (nights <= 0) {
    return { total: 0, nights: 0, hasCustomRates: false };
  }

  let total = 0;
  let hasCustomRates = false;

  for (let i = 0; i < nights; i += 1) {
    const nightIso = addDays(checkIn, i);
    const info = getNightPrice(room, nightIso, dailyRates);
    total += info.price;
    if (info.isOverride) hasCustomRates = true;
  }

  return { total, nights, hasCustomRates };
}
