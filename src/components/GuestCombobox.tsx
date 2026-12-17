import { Check, Search, UserPlus, X } from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import type { Guest } from '../types/schedule';
import { filterGuests, formatStaysPl, hasExactGuestMatch } from '../utils/guestSearch';

interface GuestComboboxProps {
  id: string;
  inputRef?: RefObject<HTMLInputElement | null>;
  value: string;
  selectedGuestId?: string;
  guests: Guest[];
  stayCountByGuestId: Map<string, number>;
  justCreatedNotice?: boolean;
  onChangeText: (text: string) => void;
  onSelectGuest: (guest: Guest) => void;
  onCreateGuest: (name: string) => void;
}

export function GuestCombobox({
  id,
  inputRef,
  value,
  selectedGuestId,
  guests,
  stayCountByGuestId,
  justCreatedNotice = false,
  onChangeText,
  onSelectGuest,
  onCreateGuest,
}: GuestComboboxProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const trimmed = value.trim();

  const matches = useMemo(() => filterGuests(guests, value), [guests, value]);
  const showCreateCta = trimmed.length >= 2 && !hasExactGuestMatch(guests, value);
  const totalItems = matches.length + (showCreateCta ? 1 : 0);

  // Resetuj podświetlenie przy zmianie wyników
  useEffect(() => {
    setHighlightedIndex(0);
  }, [value, isOpen]);

  // Zamykanie po kliknięciu poza komponentem
  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [isOpen]);

  const handleSelect = (guest: Guest) => {
    onSelectGuest(guest);
    setIsOpen(false);
  };

  const handleCreate = () => {
    if (!trimmed) return;
    onCreateGuest(trimmed);
    setIsOpen(false);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape' && isOpen) {
      e.preventDefault();
      e.stopPropagation();
      setIsOpen(false);
      return;
    }

    if (!isOpen) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (totalItems > 0) {
        setHighlightedIndex((prev) => (prev + 1) % totalItems);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (totalItems > 0) {
        setHighlightedIndex((prev) => (prev - 1 + totalItems) % totalItems);
      }
    } else if (e.key === 'Enter' && totalItems > 0) {
      e.preventDefault();
      if (highlightedIndex < matches.length) {
        handleSelect(matches[highlightedIndex]);
      } else if (showCreateCta) {
        handleCreate();
      }
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-400"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          aria-controls={`${id}-listbox`}
          autoComplete="off"
          placeholder="Szukaj klienta lub wpisz nowego..."
          value={value}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            onChangeText(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          className="h-10 w-full rounded-lg border border-stone-300 bg-white pr-8 pl-9 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/15"
        />

        {value && (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Wyczyść pole gościa"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onChangeText('');
              setIsOpen(true);
              inputRef?.current?.focus();
            }}
            className="absolute top-1/2 right-2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {justCreatedNotice && (
        <p className="mt-1 text-[11px] font-medium text-emerald-700">
          Dodano nowego klienta do bazy.
        </p>
      )}

      {isOpen && (matches.length > 0 || showCreateCta || trimmed.length > 0) && (
        <div
          id={`${id}-listbox`}
          role="listbox"
          className="absolute right-0 left-0 z-30 mt-1.5 max-h-64 overflow-y-auto rounded-lg border border-stone-200 bg-white py-1 shadow-lg"
        >
          {matches.length > 0 ? (
            matches.map((guest, idx) => {
              const isHighlighted = idx === highlightedIndex;
              const isSelected = selectedGuestId === guest.id;
              const stays = stayCountByGuestId.get(guest.id) ?? 0;

              return (
                <button
                  key={guest.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onClick={() => handleSelect(guest)}
                  className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors ${
                    isHighlighted ? 'bg-stone-100' : 'bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-stone-900">
                      {guest.name}
                    </div>
                    {(guest.phone || guest.email) && (
                      <div className="truncate text-xs text-stone-500 tabular-nums">
                        {[guest.phone, guest.email].filter(Boolean).join(' · ')}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {stays > 0 && (
                      <span className="text-[11px] text-stone-400 tabular-nums">
                        {formatStaysPl(stays)}
                      </span>
                    )}
                    {isSelected && (
                      <Check className="h-4 w-4 text-emerald-700" />
                    )}
                  </div>
                </button>
              );
            })
          ) : (
            <div className="px-3 py-2 text-xs text-stone-500">
              Brak pasujących klientów w bazie
            </div>
          )}

          {showCreateCta && (
            <div className={matches.length > 0 ? 'mt-1 border-t border-stone-100 pt-1' : ''}>
              <button
                type="button"
                role="option"
                aria-selected={false}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setHighlightedIndex(matches.length)}
                onClick={handleCreate}
                className={`flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-medium text-emerald-700 transition-colors ${
                  highlightedIndex === matches.length ? 'bg-emerald-50' : 'hover:bg-emerald-50/70'
                }`}
              >
                <UserPlus className="h-4 w-4 shrink-0" />
                <span className="truncate">
                  Dodaj klienta „{trimmed}”
                </span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
