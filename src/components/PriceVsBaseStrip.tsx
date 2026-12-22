import { useMemo } from 'react';
import type { DailyRatesMap, RoomType } from '../types/schedule';
import { formatDatePl, isWeekend } from '../utils/dateUtils';
import { getNightPrice } from '../utils/pricing';

interface PriceVsBaseStripProps {
  roomType: RoomType;
  dates: string[];
  dailyRates: DailyRatesMap;
  dayWidth: number;
  roomColWidth: number;
  today: string;
}

const CHART_HEIGHT = 38;
const PAD_Y = 5;

export function PriceVsBaseStrip({
  roomType,
  dates,
  dailyRates,
  dayWidth,
  roomColWidth,
  today,
}: PriceVsBaseStripProps) {
  const base = roomType.pricePerNight;

  const stats = useMemo(() => {
    let sum = 0;
    let min = Infinity;
    let max = -Infinity;
    let overrideCount = 0;

    const points = dates.map((dateIso) => {
      const { price, isOverride } = getNightPrice(roomType, dateIso, dailyRates);
      sum += price;
      if (price < min) min = price;
      if (price > max) max = price;
      if (isOverride) overrideCount += 1;
      const deltaPct = base > 0 ? Math.round(((price - base) / base) * 100) : 0;
      return { dateIso, price, isOverride, deltaPct };
    });

    const count = Math.max(1, points.length);
    const avg = Math.round(sum / count);
    const avgDeltaPct = base > 0 ? Math.round(((avg - base) / base) * 100) : 0;

    const rawMin = Math.min(base, min);
    const rawMax = Math.max(base, max);
    const span = rawMax - rawMin;
    const domainMin = span === 0 ? Math.max(0, base * 0.8) : Math.max(0, rawMin - span * 0.15);
    const domainMax = span === 0 ? base * 1.2 : rawMax + span * 0.15;

    return {
      points,
      avg,
      avgDeltaPct,
      min,
      max,
      overrideCount,
      domainMin,
      domainMax,
    };
  }, [roomType, dates, dailyRates, base]);

  const timelineWidth = dates.length * dayWidth;
  const domainSpan = Math.max(1, stats.domainMax - stats.domainMin);
  const innerHeight = CHART_HEIGHT - PAD_Y * 2;

  const yFor = (price: number) =>
    PAD_Y + innerHeight - ((price - stats.domainMin) / domainSpan) * innerHeight;

  const baseY = yFor(base);
  const barWidth = Math.max(6, Math.min(18, Math.round(dayWidth * 0.42)));

  const polylinePoints = stats.points
    .map((pt, idx) => {
      const x = idx * dayWidth + dayWidth / 2;
      const y = yFor(pt.price);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const deltaPillClass =
    stats.avgDeltaPct > 0
      ? 'bg-amber-100 text-amber-900'
      : stats.avgDeltaPct < 0
        ? 'bg-sky-100 text-sky-900'
        : 'bg-stone-200/80 text-stone-600';

  const deltaLabel =
    stats.avgDeltaPct > 0
      ? `+${stats.avgDeltaPct}%`
      : stats.avgDeltaPct < 0
        ? `${stats.avgDeltaPct}%`
        : '= baza';

  return (
    <div className="flex border-b border-stone-200/80 bg-white">
      <div
        style={{ width: roomColWidth }}
        className="sticky left-0 z-20 flex shrink-0 flex-col justify-center border-r border-stone-200 bg-stone-50/95 px-3 py-1 sm:px-4"
      >
        <div className="flex items-center gap-1.5 text-[10px] leading-tight">
          <span className="font-medium text-stone-600 tabular-nums">
            Śr. <strong className="font-semibold text-stone-900">{stats.avg} zł</strong>
          </span>
          <span
            className={`rounded-full px-1.5 py-0.25 text-[9px] font-semibold tabular-nums ${deltaPillClass}`}
          >
            {deltaLabel}
          </span>
        </div>
        <div className="mt-0.5 truncate text-[9px] text-stone-400 tabular-nums">
          {stats.min === stats.max && stats.min === base
            ? `Stała cena bazowa (${base} zł)`
            : `Zakres: ${stats.min}–${stats.max} zł · ${stats.overrideCount} zm.`}
        </div>
      </div>

      <svg
        width={timelineWidth}
        height={CHART_HEIGHT}
        viewBox={`0 0 ${timelineWidth} ${CHART_HEIGHT}`}
        className="block shrink-0 select-none"
        role="img"
        aria-label={`Wykres ceny dziennej względem ceny bazowej ${base} zł dla ${roomType.name}`}
      >
        {/* Tło weekendów / dzisiaj i siatka kolumn */}
        {stats.points.map((pt, idx) => {
          const x = idx * dayWidth;
          const isTodayCell = pt.dateIso === today;
          const weekend = isWeekend(pt.dateIso);
          return (
            <g key={pt.dateIso}>
              {(isTodayCell || weekend) && (
                <rect
                  x={x}
                  y={0}
                  width={dayWidth}
                  height={CHART_HEIGHT}
                  fill={isTodayCell ? '#ecfdf5' : '#fafaf9'}
                />
              )}
              <line
                x1={x + dayWidth}
                y1={0}
                x2={x + dayWidth}
                y2={CHART_HEIGHT}
                stroke="#e7e5e4"
                strokeWidth={1}
              />
            </g>
          );
        })}

        {/* Linia odniesienia ceny bazowej */}
        <line
          x1={0}
          y1={baseY}
          x2={timelineWidth}
          y2={baseY}
          stroke="#a8a29e"
          strokeWidth={1}
          strokeDasharray="3 3"
        />

        {/* Słupki odchylenia od ceny bazowej */}
        {stats.points.map((pt, idx) => {
          const cx = idx * dayWidth + dayWidth / 2;
          const py = yFor(pt.price);
          const diff = pt.price - base;

          if (diff === 0) {
            return (
              <circle
                key={pt.dateIso}
                cx={cx}
                cy={baseY}
                r={2}
                fill="#a8a29e"
              />
            );
          }

          const barTop = Math.min(baseY, py);
          const barHeight = Math.max(2, Math.abs(baseY - py));
          return (
            <rect
              key={pt.dateIso}
              x={cx - barWidth / 2}
              y={barTop}
              width={barWidth}
              height={barHeight}
              rx={2}
              fill={diff > 0 ? '#f59e0b' : '#0ea5e9'}
              fillOpacity={0.75}
            />
          );
        })}

        {/* Linia trendu ceny */}
        {stats.points.length > 1 && (
          <polyline
            fill="none"
            stroke="#44403c"
            strokeOpacity={0.55}
            strokeWidth={1.25}
            strokeLinejoin="round"
            strokeLinecap="round"
            points={polylinePoints}
          />
        )}

        {/* Punkty i tooltipy */}
        {stats.points.map((pt, idx) => {
          const x = idx * dayWidth;
          const cx = x + dayWidth / 2;
          const py = yFor(pt.price);
          const deltaText =
            pt.deltaPct === 0
              ? 'cena bazowa'
              : `${pt.deltaPct > 0 ? '+' : ''}${pt.deltaPct}% vs baza ${base} zł`;
          return (
            <g key={pt.dateIso}>
              {pt.price !== base && (
                <circle
                  cx={cx}
                  cy={py}
                  r={2.2}
                  fill={pt.price > base ? '#b45309' : '#0369a1'}
                />
              )}
              <rect
                x={x}
                y={0}
                width={dayWidth}
                height={CHART_HEIGHT}
                fill="transparent"
              >
                <title>
                  {`${formatDatePl(pt.dateIso)}: ${pt.price} zł (${deltaText})`}
                </title>
              </rect>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
