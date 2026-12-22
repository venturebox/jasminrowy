import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  RESERVATION_STATUS_META,
  type ReservationStatus,
  type RoomType,
} from '../types/schedule';
import { formatCurrencyPl } from '../utils/dateUtils';
import type { RoomTypeGroup } from '../utils/roomGrouping';

interface RoomTypeSelectProps {
  id: string;
  value: string;
  groups: RoomTypeGroup[];
  availabilityByTypeId?: Record<string, { free: number; total: number }>;
  onChange: (roomTypeId: string) => void;
}

export function RoomTypeSelect({
  id,
  value,
  groups,
  availabilityByTypeId,
  onChange,
}: RoomTypeSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const flatTypes = useMemo(() => groups.flatMap((g) => g.roomTypes), [groups]);
  const selectedType: RoomType | undefined = useMemo(
    () => flatTypes.find((t) => t.id === value),
    [flatTypes, value],
  );

  useEffect(() => {
    if (!isOpen) return;
    const idx = flatTypes.findIndex((t) => t.id === value);
    setHighlightedIndex(idx >= 0 ? idx : 0);

    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [isOpen, flatTypes, value]);

  const handleSelect = (roomTypeId: string) => {
    onChange(roomTypeId);
    setIsOpen(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Escape' && isOpen) {
      e.preventDefault();
      e.stopPropagation();
      setIsOpen(false);
      return;
    }

    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % flatTypes.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + flatTypes.length) % flatTypes.length);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const target = flatTypes[highlightedIndex];
      if (target) handleSelect(target.id);
    }
  };

  let runningIndex = 0;

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        role="combobox"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-controls={`${id}-listbox`}
        onClick={() => setIsOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={`flex h-10 w-full items-center justify-between gap-2 rounded-lg border bg-white px-3 text-left text-sm transition focus:outline-none ${
          isOpen
            ? 'border-emerald-700 ring-2 ring-emerald-700/15'
            : 'border-stone-300 hover:border-stone-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15'
        }`}
      >
        <span className="flex min-w-0 items-baseline gap-1.5 truncate">
          <span className="truncate font-medium text-stone-900">
            {selectedType ? selectedType.name : 'Wybierz typ pokoju'}
          </span>
          {selectedType && (
            <span className="shrink-0 text-xs text-stone-500 tabular-nums">
              · {formatCurrencyPl(selectedType.pricePerNight)}/noc
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-stone-400 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-stone-600' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          id={`${id}-listbox`}
          role="listbox"
          className="absolute right-0 left-0 z-30 mt-1.5 max-h-72 overflow-y-auto rounded-lg border border-stone-200 bg-white py-1 shadow-lg"
        >
          {groups.map((group, groupIdx) => (
            <div
              key={group.key}
              className={groupIdx > 0 ? 'mt-1 border-t border-stone-100 pt-1' : ''}
            >
              <div className="px-3 pt-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                {group.label}
              </div>

              {group.roomTypes.map((roomType) => {
                const idx = runningIndex++;
                const isSelected = roomType.id === value;
                const isHighlighted = idx === highlightedIndex;
                const avail = availabilityByTypeId?.[roomType.id];

                return (
                  <button
                    key={roomType.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => handleSelect(roomType.id)}
                    className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors ${
                      isHighlighted ? 'bg-stone-100' : 'bg-white'
                    }`}
                  >
                    <div className="min-w-0">
                      <div
                        className={`truncate text-sm ${
                          isSelected ? 'font-semibold text-stone-900' : 'font-medium text-stone-800'
                        }`}
                      >
                        {roomType.name}
                      </div>
                      <div className="text-xs text-stone-500 tabular-nums">
                        do {roomType.capacity} os. · {formatCurrencyPl(roomType.pricePerNight)}/noc
                        {avail && (
                          <span
                            className={`ml-1.5 font-medium ${
                              avail.free > 0 ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            · wolne: {avail.free}/{avail.total}
                          </span>
                        )}
                      </div>
                    </div>

                    {isSelected && <Check className="h-4 w-4 shrink-0 text-emerald-700" />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const STATUS_OPTIONS: ReservationStatus[] = ['confirmed', 'deposit', 'pending', 'checked_in'];

interface StatusSelectProps {
  id: string;
  value: ReservationStatus;
  onChange: (status: ReservationStatus) => void;
  disabledReasons?: Partial<Record<ReservationStatus, string>>;
}

export function StatusSelect({ id, value, onChange, disabledReasons }: StatusSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedMeta = RESERVATION_STATUS_META[value];

  useEffect(() => {
    if (!isOpen) return;
    const idx = STATUS_OPTIONS.indexOf(value);
    setHighlightedIndex(idx >= 0 ? idx : 0);

    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [isOpen, value]);

  const handleSelect = (status: ReservationStatus) => {
    if (disabledReasons?.[status]) return;
    onChange(status);
    setIsOpen(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Escape' && isOpen) {
      e.preventDefault();
      e.stopPropagation();
      setIsOpen(false);
      return;
    }

    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % STATUS_OPTIONS.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + STATUS_OPTIONS.length) % STATUS_OPTIONS.length);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleSelect(STATUS_OPTIONS[highlightedIndex]);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        role="combobox"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-controls={`${id}-listbox`}
        onClick={() => setIsOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={`flex h-10 w-full items-center justify-between gap-2 rounded-lg border bg-white px-2.5 text-left text-sm transition focus:outline-none ${
          isOpen
            ? 'border-emerald-700 ring-2 ring-emerald-700/15'
            : 'border-stone-300 hover:border-stone-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15'
        }`}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          <span className={`h-2.5 w-2.5 shrink-0 rounded-xs ${selectedMeta.dotColor}`} />
          <span className="truncate font-medium text-stone-900">{selectedMeta.label}</span>
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-stone-400 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-stone-600' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          id={`${id}-listbox`}
          role="listbox"
          className="absolute right-0 left-0 z-30 mt-1.5 overflow-hidden rounded-lg border border-stone-200 bg-white py-1 shadow-lg"
        >
          {STATUS_OPTIONS.map((opt, idx) => {
            const meta = RESERVATION_STATUS_META[opt];
            const isSelected = opt === value;
            const isHighlighted = idx === highlightedIndex;
            const disabledReason = !isSelected ? disabledReasons?.[opt] : undefined;
            const isDisabled = Boolean(disabledReason);

            return (
              <button
                key={opt}
                type="button"
                role="option"
                aria-selected={isSelected}
                aria-disabled={isDisabled}
                disabled={isDisabled}
                title={disabledReason}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => {
                  if (!isDisabled) setHighlightedIndex(idx);
                }}
                onClick={() => handleSelect(opt)}
                className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors ${
                  isDisabled
                    ? 'cursor-not-allowed bg-stone-50/60 opacity-55'
                    : isHighlighted
                      ? 'bg-stone-100'
                      : 'bg-white'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-xs ${meta.dotColor}`} />
                  <span className="flex flex-col">
                    <span className={isSelected ? 'font-semibold text-stone-900' : 'text-stone-800'}>
                      {meta.label}
                    </span>
                    {disabledReason && (
                      <span className="text-[11px] text-stone-500">{disabledReason}</span>
                    )}
                  </span>
                </span>
                {isSelected && <Check className="h-4 w-4 shrink-0 text-emerald-700" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
