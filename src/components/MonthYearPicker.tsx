import { Calendar, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  formatMonthYear,
  getYearMonth,
  MONTH_NAMES_SHORT,
  todayIso,
} from '../utils/dateUtils';

interface MonthYearPickerProps {
  /** Aktualnie wyświetlana data (np. początek zakresu) */
  activeDateIso: string;
  onSelectMonthYear: (year: number, monthIndex: number) => void;
}

export function MonthYearPicker({
  activeDateIso,
  onSelectMonthYear,
}: MonthYearPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { year: activeYear, month: activeMonth } = getYearMonth(activeDateIso);
  const { year: todayYear, month: todayMonth } = getYearMonth(todayIso());

  const [browsedYear, setBrowsedYear] = useState(activeYear);
  const [yearGridMode, setYearGridMode] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setBrowsedYear(activeYear);
    setYearGridMode(false);

    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, activeYear]);

  const decadeStart = Math.floor(browsedYear / 12) * 12;
  const yearOptions = Array.from({ length: 12 }, (_, idx) => decadeStart + idx);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`inline-flex h-9 items-center gap-2 rounded-lg border bg-white px-3 text-xs font-medium text-stone-800 transition sm:h-8 ${
          isOpen
            ? 'border-emerald-700 ring-2 ring-emerald-700/15'
            : 'border-stone-200 hover:border-stone-300 hover:bg-stone-50'
        }`}
      >
        <Calendar className="h-3.5 w-3.5 text-stone-400" />
        <span className="tabular-nums">{formatMonthYear(activeDateIso)}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-stone-400 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-stone-600' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Wybierz miesiąc i rok"
          className="absolute left-0 z-50 mt-1.5 w-64 rounded-lg border border-stone-200 bg-white p-3 shadow-lg"
        >
          {/* Nawigacja rokiem / dekadą */}
          <div className="mb-2.5 flex items-center justify-between">
            <button
              type="button"
              aria-label={yearGridMode ? 'Poprzednie lata' : 'Poprzedni rok'}
              onClick={() =>
                setBrowsedYear((y) => (yearGridMode ? y - 12 : y - 1))
              }
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-stone-600 transition hover:bg-stone-100 hover:text-stone-900"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setYearGridMode((prev) => !prev)}
              className="rounded-md px-2.5 py-1 text-sm font-semibold text-stone-900 tabular-nums transition hover:bg-stone-100"
            >
              {yearGridMode
                ? `${yearOptions[0]} – ${yearOptions[yearOptions.length - 1]}`
                : browsedYear}
            </button>

            <button
              type="button"
              aria-label={yearGridMode ? 'Następne lata' : 'Następny rok'}
              onClick={() =>
                setBrowsedYear((y) => (yearGridMode ? y + 12 : y + 1))
              }
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-stone-600 transition hover:bg-stone-100 hover:text-stone-900"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {yearGridMode ? (
            /* Siatka 12 lat — nieograniczony wybór lat w przód i wstecz */
            <div className="grid grid-cols-3 gap-1.5">
              {yearOptions.map((year) => {
                const isSelected = year === activeYear;
                const isCurrent = year === todayYear;
                return (
                  <button
                    key={year}
                    type="button"
                    onClick={() => {
                      setBrowsedYear(year);
                      setYearGridMode(false);
                    }}
                    className={`h-9 rounded-md text-xs font-medium tabular-nums transition ${
                      isSelected
                        ? 'bg-emerald-700 text-white'
                        : isCurrent
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                          : 'text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    {year}
                  </button>
                );
              })}
            </div>
          ) : (
            /* Siatka 12 miesięcy */
            <div className="grid grid-cols-3 gap-1.5">
              {MONTH_NAMES_SHORT.map((label, monthIdx) => {
                const isSelected =
                  browsedYear === activeYear && monthIdx === activeMonth;
                const isCurrent =
                  browsedYear === todayYear && monthIdx === todayMonth;

                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      onSelectMonthYear(browsedYear, monthIdx);
                      setIsOpen(false);
                    }}
                    className={`h-9 rounded-md text-xs font-medium transition ${
                      isSelected
                        ? 'bg-emerald-700 text-white'
                        : isCurrent
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                          : 'text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Szybki powrót do bieżącego miesiąca */}
          <div className="mt-2.5 border-t border-stone-100 pt-2">
            <button
              type="button"
              onClick={() => {
                onSelectMonthYear(todayYear, todayMonth);
                setIsOpen(false);
              }}
              className="w-full rounded-md py-1.5 text-center text-xs font-medium text-emerald-700 transition hover:bg-emerald-50"
            >
              Bieżący miesiąc
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
