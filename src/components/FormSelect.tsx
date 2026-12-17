import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  RESERVATION_STATUS_META,
  type ReservationStatus,
  type Room,
} from '../types/schedule';
import { formatCurrencyPl } from '../utils/dateUtils';
import type { RoomGroup } from '../utils/roomGrouping';

interface RoomSelectProps {
  id: string;
  value: string;
  groups: RoomGroup[];
  onChange: (roomId: string) => void;
}

export function RoomSelect({ id, value, groups, onChange }: RoomSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const flatRooms = useMemo(() => groups.flatMap((g) => g.rooms), [groups]);
  const selectedRoom: Room | undefined = useMemo(
    () => flatRooms.find((r) => r.id === value),
    [flatRooms, value],
  );

  useEffect(() => {
    if (!isOpen) return;
    const idx = flatRooms.findIndex((r) => r.id === value);
    setHighlightedIndex(idx >= 0 ? idx : 0);

    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [isOpen, flatRooms, value]);

  const handleSelect = (roomId: string) => {
    onChange(roomId);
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
      setHighlightedIndex((prev) => (prev + 1) % flatRooms.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + flatRooms.length) % flatRooms.length);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const target = flatRooms[highlightedIndex];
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
            {selectedRoom ? selectedRoom.name : 'Wybierz pokój'}
          </span>
          {selectedRoom && (
            <span className="shrink-0 text-xs text-stone-500 tabular-nums">
              · {formatCurrencyPl(selectedRoom.pricePerNight)}/noc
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

              {group.rooms.map((room) => {
                const idx = runningIndex++;
                const isSelected = room.id === value;
                const isHighlighted = idx === highlightedIndex;

                return (
                  <button
                    key={room.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onClick={() => handleSelect(room.id)}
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
                        {room.name}
                      </div>
                      <div className="text-xs text-stone-500 tabular-nums">
                        {room.capacity} os. · {formatCurrencyPl(room.pricePerNight)}/noc · {room.floor}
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
}

export function StatusSelect({ id, value, onChange }: StatusSelectProps) {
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

            return (
              <button
                key={opt}
                type="button"
                role="option"
                aria-selected={isSelected}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setHighlightedIndex(idx)}
                onClick={() => handleSelect(opt)}
                className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors ${
                  isHighlighted ? 'bg-stone-100' : 'bg-white'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-xs ${meta.dotColor}`} />
                  <span className={isSelected ? 'font-semibold text-stone-900' : 'text-stone-800'}>
                    {meta.label}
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
