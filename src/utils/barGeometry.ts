import { diffDays } from './dateUtils';

export interface BarGeometry {
  visible: boolean;
  /** Pozycja od lewej krawędzi siatki dni (w pikselach) */
  left: number;
  /** Szerokość paska (w pikselach) */
  width: number;
  /** Czy początek rezerwacji wykracza przed widoczny zakres */
  clippedLeft: boolean;
  /** Czy koniec rezerwacji wykracza poza widoczny zakres */
  clippedRight: boolean;
  /** Całkowita liczba nocy rezerwacji */
  nights: number;
}

const HORIZONTAL_GAP_PX = 2;

/**
 * Oblicza pozycję i szerokość paska rezerwacji w układzie pełnodniowym:
 * każda noc zajmuje całą kolumnę dnia od lewej do prawej krawędzi
 * (przedział [checkIn, checkOut)).
 *
 * Przy zmianie turnusu tego samego dnia (A.checkOut === B.checkIn)
 * paski stykają się czysto na granicy dni z subtelną przerwą (4px).
 */
export function calculateBarGeometry(
  checkIn: string,
  checkOut: string,
  rangeStart: string,
  totalDays: number,
  dayWidth: number,
): BarGeometry {
  const nights = diffDays(checkIn, checkOut);
  if (nights <= 0 || totalDays <= 0) {
    return {
      visible: false,
      left: 0,
      width: 0,
      clippedLeft: false,
      clippedRight: false,
      nights: Math.max(0, nights),
    };
  }

  const totalWidth = totalDays * dayWidth;
  const rawStartPx = diffDays(rangeStart, checkIn) * dayWidth;
  const rawEndPx = diffDays(rangeStart, checkOut) * dayWidth;

  if (rawEndPx <= 0 || rawStartPx >= totalWidth) {
    return {
      visible: false,
      left: 0,
      width: 0,
      clippedLeft: false,
      clippedRight: false,
      nights,
    };
  }

  const clippedLeft = rawStartPx < 0;
  const clippedRight = rawEndPx > totalWidth;

  const startPx = clippedLeft ? 0 : rawStartPx + HORIZONTAL_GAP_PX;
  const endPx = clippedRight ? totalWidth : rawEndPx - HORIZONTAL_GAP_PX;
  const width = Math.max(0, endPx - startPx);

  return {
    visible: width > 0,
    left: startPx,
    width,
    clippedLeft,
    clippedRight,
    nights,
  };
}
