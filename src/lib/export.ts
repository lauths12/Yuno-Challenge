// ============================================================
// CSV Export Utilities
// ============================================================

import type { Transaction, ReconciliationSummary, DiscrepancyReason } from '@/types';

// ============================================================
// CSV Escape Helper
// ============================================================

function escapeCSV(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  // Escape if value contains comma, quote, or newline
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCSVRow(values: (string | number | null | undefined)[]): string {
  return values.map(escapeCSV).join(',');
}

// ============================================================
// Download Trigger
// ============================================================

function downloadCSV(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();

  // Cleanup
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 100);
}

// ============================================================
// Transaction Export
// ============================================================

const TRANSACTION_HEADERS = [
  'ID',
  'Merchant Reference',
  'Country',
  'Currency',
  'Settlement Currency',
  'Payment Method',
  'Status',
  'Match Status',
  'Authorized Amount',
  'Processing Fee Rate',
  'Processing Fee Fixed',
  'Processing Fee Total',
  'Exchange Rate at Auth',
  'Exchange Rate at Settlement',
  'Expected Settlement Amount (USD)',
  'Actual Settled Amount (USD)',
  'Discrepancy Amount (USD)',
  'Discrepancy Reasons',
  'Customer Name',
  'Customer Email',
  'Authorized At',
  'Settled At',
  'Created At',
  'Refund Count',
  'Total Refund Amount',
  'Chargeback Count',
  'Total Chargeback Amount',
];

export function exportToCSV(
  transactions: Transaction[],
  filename?: string
): void {
  const rows: string[] = [];
  rows.push(toCSVRow(TRANSACTION_HEADERS));

  for (const tx of transactions) {
    const totalRefundAmount = tx.refunds.reduce((sum, r) => sum + r.amount, 0);
    const totalChargebackAmount = tx.chargebacks.reduce(
      (sum, cb) => sum + cb.amount,
      0
    );

    rows.push(
      toCSVRow([
        tx.id,
        tx.merchantReference,
        tx.country,
        tx.currency,
        tx.settlementCurrency,
        tx.paymentMethod,
        tx.status,
        tx.matchStatus,
        tx.authorizedAmount,
        tx.processingFeeRate,
        tx.processingFeeFixed,
        tx.processingFeeTotal,
        tx.exchangeRateAtAuth,
        tx.exchangeRateAtSettlement,
        tx.expectedSettlementAmount,
        tx.actualSettledAmount,
        tx.discrepancyAmount,
        tx.discrepancyReasons.join('; '),
        tx.customerName,
        tx.customerEmail,
        tx.authorizedAt,
        tx.settledAt,
        tx.createdAt,
        tx.refunds.length,
        totalRefundAmount > 0 ? totalRefundAmount : null,
        tx.chargebacks.length,
        totalChargebackAmount > 0 ? totalChargebackAmount : null,
      ])
    );
  }

  const csvContent = rows.join('\n');
  const defaultFilename = `yuno-transactions-${formatDateForFilename(new Date())}.csv`;
  downloadCSV(csvContent, filename ?? defaultFilename);
}

// ============================================================
// Summary Export
// ============================================================

export function exportSummaryToCSV(
  summary: ReconciliationSummary,
  filename?: string
): void {
  const rows: string[] = [];

  // Overview section
  rows.push('=== Reconciliation Summary ===');
  rows.push('');
  rows.push(toCSVRow(['Metric', 'Value']));
  rows.push(toCSVRow(['Total Transactions', summary.totalTransactions]));
  rows.push(toCSVRow(['Total Discrepancies', summary.totalDiscrepancies]));
  rows.push(
    toCSVRow([
      'Total Discrepancy Amount (USD)',
      summary.totalDiscrepancyAmount,
    ])
  );
  rows.push(
    toCSVRow(['Total Settled Amount (USD)', summary.totalSettledAmount])
  );
  rows.push(
    toCSVRow([
      'Reconciliation Rate',
      `${(summary.reconciliationRate * 100).toFixed(2)}%`,
    ])
  );

  // Discrepancy by reason
  rows.push('');
  rows.push('=== Discrepancy by Reason ===');
  rows.push('');
  rows.push(toCSVRow(['Reason', 'Amount (USD)']));

  const reasons = Object.keys(summary.discrepancyByReason) as DiscrepancyReason[];
  for (const reason of reasons) {
    rows.push(toCSVRow([reason, summary.discrepancyByReason[reason]]));
  }

  // Discrepancy by country
  rows.push('');
  rows.push('=== Discrepancy by Country ===');
  rows.push('');
  rows.push(toCSVRow(['Country', 'Amount (USD)']));

  const countryCodes = Object.keys(summary.discrepancyByCountry) as Array<
    keyof typeof summary.discrepancyByCountry
  >;
  for (const country of countryCodes) {
    rows.push(toCSVRow([country, summary.discrepancyByCountry[country]]));
  }

  // Daily trend
  rows.push('');
  rows.push('=== Daily Trend ===');
  rows.push('');
  rows.push(
    toCSVRow([
      'Date',
      'Match Count',
      'Discrepancy Count',
      'Discrepancy Amount (USD)',
      'Total Amount',
    ])
  );

  for (const point of summary.dailyTrend) {
    rows.push(
      toCSVRow([
        point.date,
        point.matchCount,
        point.discrepancyCount,
        point.discrepancyAmount,
        point.totalAmount,
      ])
    );
  }

  const csvContent = rows.join('\n');
  const defaultFilename = `yuno-reconciliation-summary-${formatDateForFilename(new Date())}.csv`;
  downloadCSV(csvContent, filename ?? defaultFilename);
}

// ============================================================
// Helpers
// ============================================================

function formatDateForFilename(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
