// ============================================================
// Core Domain Types for Yuno Reconciliation Dashboard
// ============================================================

export type Country = 'BR' | 'MX' | 'CO' | 'AR' | 'CL' | 'PE';
export type Currency = 'BRL' | 'MXN' | 'COP' | 'ARS' | 'CLP' | 'PEN' | 'USD';
export type PaymentMethod = 'credit_card' | 'debit_card' | 'bank_transfer' | 'pix' | 'oxxo' | 'pse';
export type TransactionStatus = 'authorized' | 'settled' | 'refunded' | 'partially_refunded' | 'disputed' | 'chargeback';
export type MatchStatus = 'match' | 'discrepancy' | 'pending';
export type DiscrepancyReason =
  | 'currency_fluctuation'
  | 'processing_fees'
  | 'unprocessed_refund'
  | 'chargeback'
  | 'settlement_delay'
  | 'partial_refund_pending';

// ============================================================
// Refund
// ============================================================
export interface Refund {
  id: string;
  amount: number;
  currency: Currency;
  type: 'full' | 'partial';
  status: 'processed' | 'pending';
  requestedAt: string; // ISO date
  processedAt: string | null;
  reason: string;
}

// ============================================================
// Chargeback
// ============================================================
export interface Chargeback {
  id: string;
  amount: number;
  currency: Currency;
  status: 'open' | 'won' | 'lost';
  disputedAt: string; // ISO date
  resolvedAt: string | null;
  reason: string;
}

// ============================================================
// Transaction
// ============================================================
export interface Transaction {
  id: string;
  merchantReference: string;
  country: Country;
  currency: Currency;
  settlementCurrency: Currency;
  paymentMethod: PaymentMethod;
  status: TransactionStatus;

  // Amount flow
  authorizedAmount: number;
  processingFeeRate: number;
  processingFeeFixed: number;
  processingFeeTotal: number;
  exchangeRateAtAuth: number;
  exchangeRateAtSettlement: number | null;
  expectedSettlementAmount: number;
  actualSettledAmount: number | null;

  // Discrepancy
  discrepancyAmount: number;
  discrepancyReasons: DiscrepancyReason[];
  matchStatus: MatchStatus;

  // Refunds & Chargebacks
  refunds: Refund[];
  chargebacks: Chargeback[];

  // Timeline
  authorizedAt: string; // ISO date
  settledAt: string | null;
  createdAt: string;

  // Customer
  customerName: string;
  customerEmail: string;
}

// ============================================================
// Filters
// ============================================================
export interface TransactionFilters {
  dateRange: { from: Date; to: Date } | null;
  countries: Country[];
  currencies: Currency[];
  statuses: TransactionStatus[];
  matchStatuses: MatchStatus[];
  searchQuery: string;
}

// ============================================================
// Dashboard Summary
// ============================================================
export interface ReconciliationSummary {
  totalTransactions: number;
  totalDiscrepancies: number;
  totalDiscrepancyAmount: number;
  totalSettledAmount: number;
  reconciliationRate: number; // percentage of matching transactions
  discrepancyByReason: Record<DiscrepancyReason, number>;
  discrepancyByCountry: Record<Country, number>;
  dailyTrend: DailyTrendPoint[];
}

export interface DailyTrendPoint {
  date: string;
  matchCount: number;
  discrepancyCount: number;
  discrepancyAmount: number;
  totalAmount: number;
}

// ============================================================
// Country Config
// ============================================================
export interface CountryConfig {
  code: Country;
  name: string;
  currency: Currency;
  currencySymbol: string;
  locale: string;
  flag: string;
  paymentMethods: PaymentMethod[];
  avgProcessingFeeRate: number;
  avgProcessingFeeFixed: number; // in local currency
  settlementDelayDays: [number, number]; // [min, max]
}

// ============================================================
// Anomaly Alert
// ============================================================
export interface AnomalyAlert {
  id: string;
  type: 'chargeback_spike' | 'settlement_delay' | 'fx_anomaly' | 'high_discrepancy';
  severity: 'warning' | 'critical';
  title: string;
  description: string;
  country: Country | null;
  detectedAt: string;
  metric: number;
  threshold: number;
}
