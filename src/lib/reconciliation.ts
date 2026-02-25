import type {
  Transaction,
  DiscrepancyReason,
  ReconciliationSummary,
  Country,
  DailyTrendPoint,
  TransactionFilters,
} from '@/types';
import { format, isWithinInterval, parseISO } from 'date-fns';

// ============================================================
// Discrepancy Calculation
// ============================================================

export function calculateDiscrepancy(tx: Transaction): number {
  if (tx.actualSettledAmount === null) return 0;
  return Math.abs(tx.expectedSettlementAmount - tx.actualSettledAmount);
}

export function getDiscrepancySign(tx: Transaction): number {
  if (tx.actualSettledAmount === null) return 0;
  return tx.expectedSettlementAmount - tx.actualSettledAmount;
}

// ============================================================
// Filter Transactions
// ============================================================

export function filterTransactions(
  transactions: Transaction[],
  filters: TransactionFilters
): Transaction[] {
  return transactions.filter((tx) => {
    // Date range
    if (filters.dateRange) {
      const txDate = parseISO(tx.authorizedAt);
      if (
        !isWithinInterval(txDate, {
          start: filters.dateRange.from,
          end: filters.dateRange.to,
        })
      ) {
        return false;
      }
    }

    // Countries
    if (filters.countries.length > 0 && !filters.countries.includes(tx.country)) {
      return false;
    }

    // Currencies
    if (filters.currencies.length > 0 && !filters.currencies.includes(tx.currency)) {
      return false;
    }

    // Statuses
    if (filters.statuses.length > 0 && !filters.statuses.includes(tx.status)) {
      return false;
    }

    // Match statuses
    if (filters.matchStatuses.length > 0 && !filters.matchStatuses.includes(tx.matchStatus)) {
      return false;
    }

    // Search query
    if (filters.searchQuery) {
      const q = filters.searchQuery.toLowerCase();
      return (
        tx.id.toLowerCase().includes(q) ||
        tx.merchantReference.toLowerCase().includes(q) ||
        tx.customerName.toLowerCase().includes(q) ||
        tx.customerEmail.toLowerCase().includes(q)
      );
    }

    return true;
  });
}

// ============================================================
// Reconciliation Summary
// ============================================================

export function calculateReconciliationSummary(
  transactions: Transaction[]
): ReconciliationSummary {
  const discrepancyReasons: Record<DiscrepancyReason, number> = {
    currency_fluctuation: 0,
    processing_fees: 0,
    unprocessed_refund: 0,
    chargeback: 0,
    settlement_delay: 0,
    partial_refund_pending: 0,
  };

  const discrepancyByCountry: Record<Country, number> = {
    BR: 0,
    MX: 0,
    CO: 0,
    AR: 0,
    CL: 0,
    PE: 0,
  };

  let totalDiscrepancies = 0;
  let totalDiscrepancyAmount = 0;
  let totalSettledAmount = 0;

  for (const tx of transactions) {
    if (tx.actualSettledAmount !== null) {
      totalSettledAmount += tx.actualSettledAmount;
    }

    if (tx.matchStatus === 'discrepancy') {
      totalDiscrepancies++;
      totalDiscrepancyAmount += tx.discrepancyAmount;
      discrepancyByCountry[tx.country] += tx.discrepancyAmount;

      for (const reason of tx.discrepancyReasons) {
        // Distribute the discrepancy amount proportionally across reasons
        discrepancyReasons[reason] += tx.discrepancyAmount / tx.discrepancyReasons.length;
      }
    }
  }

  // Round the reason amounts
  for (const key of Object.keys(discrepancyReasons) as DiscrepancyReason[]) {
    discrepancyReasons[key] = Math.round(discrepancyReasons[key] * 100) / 100;
  }

  const matchCount = transactions.filter((tx) => tx.matchStatus === 'match').length;
  const settledOrMatched = transactions.filter(
    (tx) => tx.matchStatus === 'match' || tx.matchStatus === 'discrepancy'
  ).length;

  return {
    totalTransactions: transactions.length,
    totalDiscrepancies,
    totalDiscrepancyAmount: Math.round(totalDiscrepancyAmount * 100) / 100,
    totalSettledAmount: Math.round(totalSettledAmount * 100) / 100,
    reconciliationRate: settledOrMatched > 0 ? matchCount / settledOrMatched : 1,
    discrepancyByReason: discrepancyReasons,
    discrepancyByCountry,
    dailyTrend: calculateDailyTrend(transactions),
  };
}

// ============================================================
// Daily Trend
// ============================================================

function calculateDailyTrend(transactions: Transaction[]): DailyTrendPoint[] {
  const dailyMap = new Map<
    string,
    { matchCount: number; discrepancyCount: number; discrepancyAmount: number; totalAmount: number }
  >();

  for (const tx of transactions) {
    const dateKey = format(parseISO(tx.authorizedAt), 'yyyy-MM-dd');
    const existing = dailyMap.get(dateKey) || {
      matchCount: 0,
      discrepancyCount: 0,
      discrepancyAmount: 0,
      totalAmount: 0,
    };

    existing.totalAmount += tx.authorizedAmount;

    if (tx.matchStatus === 'match') {
      existing.matchCount++;
    } else if (tx.matchStatus === 'discrepancy') {
      existing.discrepancyCount++;
      existing.discrepancyAmount += tx.discrepancyAmount;
    }

    dailyMap.set(dateKey, existing);
  }

  return Array.from(dailyMap.entries())
    .map(([date, data]) => ({
      date,
      ...data,
      discrepancyAmount: Math.round(data.discrepancyAmount * 100) / 100,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

// ============================================================
// Discrepancy Reason Labels
// ============================================================

export const DISCREPANCY_REASON_LABELS: Record<DiscrepancyReason, string> = {
  currency_fluctuation: 'Currency Fluctuation',
  processing_fees: 'Processing Fees',
  unprocessed_refund: 'Unprocessed Refund',
  chargeback: 'Chargeback',
  settlement_delay: 'Settlement Delay',
  partial_refund_pending: 'Partial Refund Pending',
};

export const DISCREPANCY_REASON_COLORS: Record<DiscrepancyReason, string> = {
  currency_fluctuation: '#f59e0b',
  processing_fees: '#6366f1',
  unprocessed_refund: '#ec4899',
  chargeback: '#ef4444',
  settlement_delay: '#8b5cf6',
  partial_refund_pending: '#f97316',
};
