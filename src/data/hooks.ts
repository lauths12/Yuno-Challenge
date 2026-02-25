// ============================================================
// React Hooks for Transaction Data Layer
// ============================================================

import { useState, useEffect, useMemo } from 'react';
import type {
  Transaction,
  TransactionFilters,
  ReconciliationSummary,
  AnomalyAlert,
  Country,
} from '@/types';
import { TRANSACTIONS } from './generator';
import { COUNTRY_CONFIGS } from './constants';
import {
  filterTransactions,
  calculateReconciliationSummary,
} from '@/lib/reconciliation';

// ============================================================
// useTransactions
// Simulates async data loading with a brief delay
// ============================================================

export function useTransactions(): {
  transactions: Transaction[];
  isLoading: boolean;
} {
  const [isLoading, setIsLoading] = useState(true);
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  useEffect(() => {
    // Simulate network delay for realistic UX
    const timer = setTimeout(() => {
      setTransactions(TRANSACTIONS);
      setIsLoading(false);
    }, 400);
    return () => clearTimeout(timer);
  }, []);

  return { transactions, isLoading };
}

// ============================================================
// useFilteredTransactions
// Applies filters and sorts by authorizedAt descending
// ============================================================

export function useFilteredTransactions(
  filters: TransactionFilters
): Transaction[] {
  const { transactions } = useTransactions();

  return useMemo(() => {
    const filtered = filterTransactions(transactions, filters);

    // Sort by most recent first
    return filtered.sort(
      (a, b) =>
        new Date(b.authorizedAt).getTime() - new Date(a.authorizedAt).getTime()
    );
  }, [transactions, filters]);
}

// ============================================================
// useTransactionById
// ============================================================

export function useTransactionById(id: string): Transaction | null {
  const { transactions } = useTransactions();

  return useMemo(
    () => transactions.find((tx) => tx.id === id) ?? null,
    [transactions, id]
  );
}

// ============================================================
// useReconciliationSummary
// ============================================================

export function useReconciliationSummary(
  transactions: Transaction[]
): ReconciliationSummary {
  return useMemo(
    () => calculateReconciliationSummary(transactions),
    [transactions]
  );
}

// ============================================================
// useAnomalyAlerts
// Smart anomaly detection across multiple dimensions
// ============================================================

export function useAnomalyAlerts(transactions: Transaction[]): AnomalyAlert[] {
  return useMemo(() => {
    if (transactions.length === 0) return [];

    const alerts: AnomalyAlert[] = [];
    const now = new Date().toISOString();

    // ── 1. Chargeback spike by country ──────────────────────
    const countries: Country[] = ['BR', 'MX', 'CO', 'AR', 'CL', 'PE'];

    for (const country of countries) {
      const countryTxs = transactions.filter((tx) => tx.country === country);
      if (countryTxs.length === 0) continue;

      const chargebackTxs = countryTxs.filter(
        (tx) => tx.status === 'chargeback' || tx.status === 'disputed'
      );
      const chargebackRate = chargebackTxs.length / countryTxs.length;

      // Threshold: >8% chargeback rate is critical, >5% is warning
      const threshold = 0.05;
      if (chargebackRate > threshold) {
        const config = COUNTRY_CONFIGS[country];
        alerts.push({
          id: `alert_cb_${country}`,
          type: 'chargeback_spike',
          severity: chargebackRate > 0.08 ? 'critical' : 'warning',
          title: `High chargeback rate in ${config.name}`,
          description: `${config.flag} ${config.name} has a ${(chargebackRate * 100).toFixed(1)}% chargeback/dispute rate across ${countryTxs.length} transactions. Investigate potential fraud patterns.`,
          country,
          detectedAt: now,
          metric: chargebackRate,
          threshold,
        });
      }
    }

    // ── 2. FX anomaly detection ─────────────────────────────
    const settledWithFx = transactions.filter(
      (tx) =>
        tx.exchangeRateAtSettlement !== null &&
        tx.exchangeRateAtAuth > 0
    );

    if (settledWithFx.length > 0) {
      // Group by currency and check for large FX swings
      const fxByCurrency = new Map<string, number[]>();

      for (const tx of settledWithFx) {
        const shift = Math.abs(
          (tx.exchangeRateAtSettlement! - tx.exchangeRateAtAuth) /
            tx.exchangeRateAtAuth
        );
        const existing = fxByCurrency.get(tx.currency) ?? [];
        existing.push(shift);
        fxByCurrency.set(tx.currency, existing);
      }

      for (const [currency, shifts] of fxByCurrency) {
        const avgShift =
          shifts.reduce((a, b) => a + b, 0) / shifts.length;
        const largeShiftCount = shifts.filter((s) => s > 0.03).length;
        const threshold = 0.025;

        if (avgShift > threshold || largeShiftCount > shifts.length * 0.2) {
          alerts.push({
            id: `alert_fx_${currency}`,
            type: 'fx_anomaly',
            severity: avgShift > 0.04 ? 'critical' : 'warning',
            title: `Unusual FX volatility for ${currency}`,
            description: `Average exchange rate shift of ${(avgShift * 100).toFixed(2)}% between authorization and settlement for ${currency}. ${largeShiftCount} of ${shifts.length} transactions show >3% deviation.`,
            country: null,
            detectedAt: now,
            metric: avgShift,
            threshold,
          });
        }
      }
    }

    // ── 3. Settlement delay detection ───────────────────────
    for (const country of countries) {
      const config = COUNTRY_CONFIGS[country];
      const countryTxs = transactions.filter((tx) => tx.country === country);
      const pendingTxs = countryTxs.filter(
        (tx) => tx.status === 'authorized' && tx.matchStatus === 'pending'
      );

      if (countryTxs.length === 0) continue;

      const pendingRate = pendingTxs.length / countryTxs.length;
      const threshold = 0.15;

      if (pendingRate > threshold) {
        // Check if any have been pending beyond max settlement delay
        const maxDelay = config.settlementDelayDays[1];
        const overdueTxs = pendingTxs.filter((tx) => {
          const authDate = new Date(tx.authorizedAt);
          const daysSinceAuth =
            (Date.now() - authDate.getTime()) / (1000 * 60 * 60 * 24);
          return daysSinceAuth > maxDelay;
        });

        if (overdueTxs.length > 0) {
          alerts.push({
            id: `alert_delay_${country}`,
            type: 'settlement_delay',
            severity: overdueTxs.length > 5 ? 'critical' : 'warning',
            title: `Settlement delays in ${config.name}`,
            description: `${config.flag} ${overdueTxs.length} transactions in ${config.name} are past the expected ${maxDelay}-day settlement window. ${pendingTxs.length} total pending.`,
            country,
            detectedAt: now,
            metric: overdueTxs.length,
            threshold: maxDelay,
          });
        }
      }
    }

    // ── 4. High overall discrepancy rate ────────────────────
    const settledTxs = transactions.filter(
      (tx) => tx.matchStatus === 'match' || tx.matchStatus === 'discrepancy'
    );

    if (settledTxs.length > 0) {
      const discrepancyTxs = settledTxs.filter(
        (tx) => tx.matchStatus === 'discrepancy'
      );
      const discrepancyRate = discrepancyTxs.length / settledTxs.length;
      const threshold = 0.15;

      if (discrepancyRate > threshold) {
        const totalDiscrepancyUsd = discrepancyTxs.reduce(
          (sum, tx) => sum + tx.discrepancyAmount,
          0
        );

        alerts.push({
          id: 'alert_high_discrepancy',
          type: 'high_discrepancy',
          severity: discrepancyRate > 0.25 ? 'critical' : 'warning',
          title: 'Elevated discrepancy rate',
          description: `${(discrepancyRate * 100).toFixed(1)}% of settled transactions have discrepancies, totaling $${totalDiscrepancyUsd.toFixed(2)} USD. Review reconciliation processes.`,
          country: null,
          detectedAt: now,
          metric: discrepancyRate,
          threshold,
        });
      }
    }

    // ── 5. Per-country high discrepancy concentration ───────
    for (const country of countries) {
      const config = COUNTRY_CONFIGS[country];
      const countrySettled = transactions.filter(
        (tx) =>
          tx.country === country &&
          (tx.matchStatus === 'match' || tx.matchStatus === 'discrepancy')
      );

      if (countrySettled.length < 5) continue;

      const countryDiscrep = countrySettled.filter(
        (tx) => tx.matchStatus === 'discrepancy'
      );
      const rate = countryDiscrep.length / countrySettled.length;
      const threshold = 0.25;

      if (rate > threshold) {
        alerts.push({
          id: `alert_disc_${country}`,
          type: 'high_discrepancy',
          severity: rate > 0.35 ? 'critical' : 'warning',
          title: `High discrepancy rate in ${config.name}`,
          description: `${config.flag} ${config.name}: ${(rate * 100).toFixed(1)}% discrepancy rate (${countryDiscrep.length}/${countrySettled.length} transactions). Investigate country-specific payment processing issues.`,
          country,
          detectedAt: now,
          metric: rate,
          threshold,
        });
      }
    }

    // Sort alerts: critical first, then warning
    alerts.sort((a, b) => {
      if (a.severity === b.severity) return 0;
      return a.severity === 'critical' ? -1 : 1;
    });

    return alerts;
  }, [transactions]);
}
