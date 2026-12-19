import type { DailyRatesMap, RoomType } from '../types/schedule';
import { addDays, diffDays } from './dateUtils';

export interface NightPriceInfo {
  price: number;
  isOverride: boolean;
  diffFromBase: number;
}

/**
 * Zwraca stawkę za konkretną noc `dateIso` w typie pokoju `roomType`
 * (uwzględniając ewentualne nadpisanie w `dailyRates`).
 */
export function getNightPrice(
  roomType: RoomType,
  dateIso: string,
  dailyRates?: DailyRatesMap,
): NightPriceInfo {
  const override = dailyRates?.[roomType.id]?.[dateIso];
  if (typeof override === 'number' && Number.isFinite(override) && override > 0) {
    return {
      price: override,
      isOverride: override !== roomType.pricePerNight,
      diffFromBase: override - roomType.pricePerNight,
    };
  }

  return {
    price: roomType.pricePerNight,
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
 * Sumuje ceny wszystkich nocy w przedziale [checkIn, checkOut) z uwzględnieniem stawek dziennych typu.
 */
export function calculateStayPrice(
  roomType: RoomType | undefined,
  checkIn: string,
  checkOut: string,
  dailyRates?: DailyRatesMap,
): StayPriceResult {
  if (!roomType || !checkIn || !checkOut) {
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
    const info = getNightPrice(roomType, nightIso, dailyRates);
    total += info.price;
    if (info.isOverride) hasCustomRates = true;
  }

  return { total, nights, hasCustomRates };
}
