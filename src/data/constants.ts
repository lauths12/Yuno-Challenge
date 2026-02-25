// ============================================================
// Country Configurations & Label Constants
// ============================================================

import type {
  Country,
  Currency,
  CountryConfig,
  PaymentMethod,
  TransactionStatus,
  MatchStatus,
  DiscrepancyReason,
} from '@/types';

// ============================================================
// Country Configs
// ============================================================

export const COUNTRY_CONFIGS: Record<Country, CountryConfig> = {
  BR: {
    code: 'BR',
    name: 'Brazil',
    currency: 'BRL',
    currencySymbol: 'R$',
    locale: 'pt-BR',
    flag: '🇧🇷',
    paymentMethods: ['credit_card', 'debit_card', 'bank_transfer', 'pix'],
    avgProcessingFeeRate: 0.032,
    avgProcessingFeeFixed: 1.5,
    settlementDelayDays: [1, 5],
  },
  MX: {
    code: 'MX',
    name: 'Mexico',
    currency: 'MXN',
    currencySymbol: '$',
    locale: 'es-MX',
    flag: '🇲🇽',
    paymentMethods: ['credit_card', 'debit_card', 'bank_transfer', 'oxxo'],
    avgProcessingFeeRate: 0.035,
    avgProcessingFeeFixed: 5.0,
    settlementDelayDays: [1, 7],
  },
  CO: {
    code: 'CO',
    name: 'Colombia',
    currency: 'COP',
    currencySymbol: '$',
    locale: 'es-CO',
    flag: '🇨🇴',
    paymentMethods: ['credit_card', 'debit_card', 'bank_transfer', 'pse'],
    avgProcessingFeeRate: 0.029,
    avgProcessingFeeFixed: 1500,
    settlementDelayDays: [2, 8],
  },
  AR: {
    code: 'AR',
    name: 'Argentina',
    currency: 'ARS',
    currencySymbol: '$',
    locale: 'es-AR',
    flag: '🇦🇷',
    paymentMethods: ['credit_card', 'debit_card', 'bank_transfer'],
    avgProcessingFeeRate: 0.038,
    avgProcessingFeeFixed: 50,
    settlementDelayDays: [2, 10],
  },
  CL: {
    code: 'CL',
    name: 'Chile',
    currency: 'CLP',
    currencySymbol: '$',
    locale: 'es-CL',
    flag: '🇨🇱',
    paymentMethods: ['credit_card', 'debit_card', 'bank_transfer'],
    avgProcessingFeeRate: 0.027,
    avgProcessingFeeFixed: 350,
    settlementDelayDays: [1, 6],
  },
  PE: {
    code: 'PE',
    name: 'Peru',
    currency: 'PEN',
    currencySymbol: 'S/',
    locale: 'es-PE',
    flag: '🇵🇪',
    paymentMethods: ['credit_card', 'debit_card', 'bank_transfer'],
    avgProcessingFeeRate: 0.031,
    avgProcessingFeeFixed: 1.0,
    settlementDelayDays: [1, 7],
  },
};

// ============================================================
// Exchange Rates to USD
// ============================================================

export const EXCHANGE_RATES_TO_USD: Record<Exclude<Currency, 'USD'>, number> = {
  BRL: 0.18,
  MXN: 0.055,
  COP: 0.00024,
  ARS: 0.001,
  CLP: 0.001,
  PEN: 0.27,
};

// ============================================================
// Payment Method Labels
// ============================================================

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  credit_card: 'Credit Card',
  debit_card: 'Debit Card',
  bank_transfer: 'Bank Transfer',
  pix: 'Pix',
  oxxo: 'OXXO',
  pse: 'PSE',
};

// ============================================================
// Transaction Status Labels & Colors
// ============================================================

export const TRANSACTION_STATUS_LABELS: Record<TransactionStatus, string> = {
  authorized: 'Authorized',
  settled: 'Settled',
  refunded: 'Refunded',
  partially_refunded: 'Partially Refunded',
  disputed: 'Disputed',
  chargeback: 'Chargeback',
};

export const TRANSACTION_STATUS_COLORS: Record<TransactionStatus, string> = {
  authorized: '#3b82f6',   // blue
  settled: '#22c55e',      // green
  refunded: '#a855f7',     // purple
  partially_refunded: '#f59e0b', // amber
  disputed: '#ef4444',     // red
  chargeback: '#dc2626',   // dark red
};

// ============================================================
// Match Status Labels & Colors
// ============================================================

export const MATCH_STATUS_LABELS: Record<MatchStatus, string> = {
  match: 'Match',
  discrepancy: 'Discrepancy',
  pending: 'Pending',
};

export const MATCH_STATUS_COLORS: Record<MatchStatus, string> = {
  match: '#22c55e',       // green
  discrepancy: '#ef4444', // red
  pending: '#f59e0b',     // amber
};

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

// ============================================================
// Amount Ranges per Country (in local currency)
// ============================================================

export const AMOUNT_RANGES: Record<Country, [number, number]> = {
  BR: [50, 5000],
  MX: [200, 25000],
  CO: [50_000, 5_000_000],
  AR: [5_000, 500_000],
  CL: [5_000, 500_000],
  PE: [20, 2000],
};

// ============================================================
// Country Weight Distribution for Generation
// ============================================================

export const COUNTRY_WEIGHTS: Record<Country, number> = {
  BR: 0.30,
  MX: 0.25,
  CO: 0.15,
  AR: 0.12,
  CL: 0.10,
  PE: 0.08,
};
