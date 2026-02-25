import { useState, useRef, useEffect } from 'react';
import { Search, X, ChevronDown, Filter } from 'lucide-react';
import { subDays, startOfDay, endOfDay, differenceInDays } from 'date-fns';
import { cn } from '@/lib/utils';
import type {
  TransactionFilters as TFilters,
  Country,
  TransactionStatus,
  MatchStatus,
} from '@/types';
import { COUNTRY_CONFIGS, TRANSACTION_STATUS_LABELS } from '@/data/constants';

interface TransactionFiltersProps {
  filters: TFilters;
  onFiltersChange: (filters: TFilters) => void;
  transactionCount: number;
}

const COUNTRIES: { code: Country; flag: string; name: string }[] = [
  { code: 'BR', flag: '🇧🇷', name: 'Brazil' },
  { code: 'MX', flag: '🇲🇽', name: 'Mexico' },
  { code: 'CO', flag: '🇨🇴', name: 'Colombia' },
  { code: 'AR', flag: '🇦🇷', name: 'Argentina' },
  { code: 'CL', flag: '🇨🇱', name: 'Chile' },
  { code: 'PE', flag: '🇵🇪', name: 'Peru' },
];

const STATUSES: { value: TransactionStatus; label: string }[] = [
  { value: 'authorized', label: 'Authorized' },
  { value: 'settled', label: 'Settled' },
  { value: 'refunded', label: 'Refunded' },
  { value: 'partially_refunded', label: 'Partially Refunded' },
  { value: 'disputed', label: 'Disputed' },
  { value: 'chargeback', label: 'Chargeback' },
];

const MATCH_STATUSES: { value: MatchStatus; label: string; color: string; activeColor: string }[] = [
  { value: 'match', label: 'Match', color: 'text-green-600', activeColor: 'bg-green-100 text-green-700 border-green-300' },
  { value: 'discrepancy', label: 'Discrepancy', color: 'text-red-600', activeColor: 'bg-red-100 text-red-700 border-red-300' },
  { value: 'pending', label: 'Pending', color: 'text-amber-600', activeColor: 'bg-amber-100 text-amber-700 border-amber-300' },
];

function useClickOutside(ref: React.RefObject<HTMLElement | null>, onClose: () => void) {
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [ref, onClose]);
}

function MultiSelectDropdown({
  label,
  options,
  selected,
  onChange,
  renderOption,
}: {
  label: string;
  options: { value: string; label: string }[];
  selected: string[];
  onChange: (selected: string[]) => void;
  renderOption?: (option: { value: string; label: string }) => React.ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useClickOutside(ref, () => setIsOpen(false));

  const toggle = (value: string) => {
    if (selected.includes(value)) {
      onChange(selected.filter((v) => v !== value));
    } else {
      onChange([...selected, value]);
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          'flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-colors',
          selected.length > 0
            ? 'border-primary/30 bg-primary/5 text-primary'
            : 'border-border bg-white text-muted-foreground hover:bg-secondary'
        )}
      >
        {label}
        {selected.length > 0 && (
          <span className="flex items-center justify-center w-5 h-5 rounded-full bg-primary text-primary-foreground text-xs">
            {selected.length}
          </span>
        )}
        <ChevronDown className={cn('w-3.5 h-3.5 transition-transform', isOpen && 'rotate-180')} />
      </button>
      {isOpen && (
        <div className="absolute z-50 mt-1 w-56 rounded-lg border border-border bg-white shadow-lg py-1">
          {options.map((option) => (
            <label
              key={option.value}
              className="flex items-center gap-3 px-3 py-2 hover:bg-secondary cursor-pointer text-sm"
            >
              <input
                type="checkbox"
                checked={selected.includes(option.value)}
                onChange={() => toggle(option.value)}
                className="rounded border-border text-primary focus:ring-primary"
              />
              {renderOption ? renderOption(option) : <span>{option.label}</span>}
            </label>
          ))}
          {selected.length > 0 && (
            <div className="border-t border-border mt-1 pt-1 px-3 py-1.5">
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Clear selection
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function TransactionFilters({ filters, onFiltersChange, transactionCount }: TransactionFiltersProps) {
  const update = (partial: Partial<TFilters>) => {
    onFiltersChange({ ...filters, ...partial });
  };

  const hasActiveFilters =
    filters.dateRange !== null ||
    filters.countries.length > 0 ||
    filters.statuses.length > 0 ||
    filters.matchStatuses.length > 0 ||
    filters.searchQuery !== '';

  const clearAll = () => {
    onFiltersChange({
      dateRange: null,
      countries: [],
      currencies: [],
      statuses: [],
      matchStatuses: [],
      searchQuery: '',
    });
  };

  return (
    <div className="bg-white rounded-lg border border-border shadow-sm p-4">
      <div className="flex flex-wrap items-center gap-3">
        {/* Filter icon */}
        <div className="flex items-center gap-2 text-muted-foreground">
          <Filter className="w-4 h-4" />
          <span className="text-sm font-medium">Filters</span>
        </div>

        <div className="w-px h-6 bg-border" />

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search ID or customer..."
            value={filters.searchQuery}
            onChange={(e) => update({ searchQuery: e.target.value })}
            className="pl-9 pr-3 py-2 rounded-lg border border-border bg-white text-sm w-56 placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          />
          {filters.searchQuery && (
            <button
              type="button"
              onClick={() => update({ searchQuery: '' })}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Date range presets + inputs */}
        <div className="flex items-center gap-1.5">
          {([7, 30, 60] as const).map((days) => {
            const isActive =
              filters.dateRange !== null &&
              Math.abs(differenceInDays(filters.dateRange.from, startOfDay(subDays(new Date(), days)))) <= 1 &&
              Math.abs(differenceInDays(filters.dateRange.to, endOfDay(new Date()))) <= 1;
            return (
              <button
                key={days}
                type="button"
                onClick={() =>
                  update({
                    dateRange: {
                      from: startOfDay(subDays(new Date(), days)),
                      to: endOfDay(new Date()),
                    },
                  })
                }
                className={cn(
                  'px-2 py-1 rounded-full text-xs font-medium transition-colors border',
                  isActive
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'border-border text-muted-foreground hover:bg-secondary'
                )}
              >
                {days}d
              </button>
            );
          })}
          <input
            type="date"
            value={filters.dateRange?.from ? filters.dateRange.from.toISOString().split('T')[0] : ''}
            onChange={(e) => {
              const from = e.target.value ? new Date(e.target.value + 'T00:00:00') : null;
              if (from) {
                update({
                  dateRange: {
                    from,
                    to: filters.dateRange?.to ?? new Date(),
                  },
                });
              } else {
                update({ dateRange: null });
              }
            }}
            className="px-3 py-2 rounded-lg border border-border bg-white text-sm text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          />
          <span className="text-muted-foreground text-xs">to</span>
          <input
            type="date"
            value={filters.dateRange?.to ? filters.dateRange.to.toISOString().split('T')[0] : ''}
            onChange={(e) => {
              const to = e.target.value ? new Date(e.target.value + 'T23:59:59') : null;
              if (to) {
                update({
                  dateRange: {
                    from: filters.dateRange?.from ?? new Date('2025-01-01'),
                    to,
                  },
                });
              } else {
                update({ dateRange: null });
              }
            }}
            className="px-3 py-2 rounded-lg border border-border bg-white text-sm text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          />
        </div>

        {/* Country multi-select */}
        <MultiSelectDropdown
          label="Country"
          options={COUNTRIES.map((c) => ({ value: c.code, label: `${c.flag} ${c.name}` }))}
          selected={filters.countries}
          onChange={(countries) => update({ countries: countries as Country[] })}
          renderOption={(option) => <span>{option.label}</span>}
        />

        {/* Status multi-select */}
        <MultiSelectDropdown
          label="Status"
          options={STATUSES.map((s) => ({ value: s.value, label: s.label }))}
          selected={filters.statuses}
          onChange={(statuses) => update({ statuses: statuses as TransactionStatus[] })}
        />

        {/* Match status toggle buttons */}
        <div className="flex items-center gap-1 rounded-lg border border-border p-0.5">
          {MATCH_STATUSES.map((ms) => (
            <button
              key={ms.value}
              type="button"
              onClick={() => {
                const current = filters.matchStatuses;
                if (current.includes(ms.value)) {
                  update({ matchStatuses: current.filter((v) => v !== ms.value) });
                } else {
                  update({ matchStatuses: [...current, ms.value] });
                }
              }}
              className={cn(
                'px-3 py-1.5 rounded-md text-xs font-medium transition-colors border border-transparent',
                filters.matchStatuses.includes(ms.value) ? ms.activeColor : 'text-muted-foreground hover:bg-secondary'
              )}
            >
              {ms.label}
            </button>
          ))}
        </div>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Clear all */}
        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearAll}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            Clear all
          </button>
        )}

        {/* Count */}
        <span className="text-sm text-muted-foreground">
          {transactionCount} transaction{transactionCount !== 1 ? 's' : ''}
        </span>
      </div>
    </div>
  );
}
