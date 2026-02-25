import type { ReconciliationSummary, AnomalyAlert, DailyTrendPoint } from '@/types';
import { format, subDays } from 'date-fns';

// ============================================================
// Helper: Generate 60 days of realistic trend data
// ============================================================

function generateDailyTrend(): DailyTrendPoint[] {
  const today = new Date();
  const points: DailyTrendPoint[] = [];

  for (let i = 59; i >= 0; i--) {
    const date = subDays(today, i);
    const dayOfWeek = date.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

    // Base volumes lower on weekends
    const baseMatchCount = isWeekend ? 12 : 20;
    const baseDiscrepancyCount = isWeekend ? 0 : 1;
    const baseDiscrepancyAmount = isWeekend ? 400 : 1800;
    const baseTotalAmount = isWeekend ? 28000 : 47000;

    // Add realistic variation
    const variation = () => 0.7 + Math.random() * 0.6; // 0.7x to 1.3x

    const matchCount = Math.round(baseMatchCount * variation());
    const discrepancyCount = Math.max(0, Math.round(baseDiscrepancyCount * variation() + (Math.random() > 0.7 ? 1 : 0)));
    const discrepancyAmount = Math.round(baseDiscrepancyAmount * variation() * 100) / 100;
    const totalAmount = Math.round(baseTotalAmount * variation() * 100) / 100;

    points.push({
      date: format(date, 'yyyy-MM-dd'),
      matchCount,
      discrepancyCount,
      discrepancyAmount: discrepancyCount === 0 ? 0 : discrepancyAmount,
      totalAmount,
    });
  }

  return points;
}

// ============================================================
// Mock Reconciliation Summary
// ============================================================

export const mockSummary: ReconciliationSummary = {
  totalTransactions: 1247,
  totalDiscrepancies: 43,
  totalDiscrepancyAmount: 127432.56,
  totalSettledAmount: 2847293.12,
  reconciliationRate: 0.965,
  discrepancyByReason: {
    currency_fluctuation: 12187.32,
    processing_fees: 45291.08,
    unprocessed_refund: 8124.45,
    chargeback: 52043.67,
    settlement_delay: 5892.14,
    partial_refund_pending: 3893.90,
  },
  discrepancyByCountry: {
    BR: 42318.75,
    MX: 28912.43,
    CO: 21456.12,
    AR: 17234.56,
    CL: 10823.34,
    PE: 6687.36,
  },
  dailyTrend: generateDailyTrend(),
};

// ============================================================
// Mock Anomaly Alerts
// ============================================================

export const mockAlerts: AnomalyAlert[] = [
  {
    id: 'alert-001',
    type: 'chargeback_spike',
    severity: 'critical',
    title: 'Chargeback Spike Detected in Brazil',
    description:
      'Chargeback rate increased by 340% in the last 24 hours for BR transactions. 12 new chargebacks detected vs. a 3-day average of 2.7.',
    country: 'BR',
    detectedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2 hours ago
    metric: 12,
    threshold: 5,
  },
  {
    id: 'alert-002',
    type: 'fx_anomaly',
    severity: 'critical',
    title: 'ARS Exchange Rate Deviation',
    description:
      'Settlement exchange rate for ARS/USD deviates by 4.2% from the authorized rate, exceeding the 2% threshold. Potential FX loss of ~$8,400.',
    country: 'AR',
    detectedAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(), // 5 hours ago
    metric: 4.2,
    threshold: 2.0,
  },
  {
    id: 'alert-003',
    type: 'settlement_delay',
    severity: 'warning',
    title: 'Settlement Delays in Colombia',
    description:
      '23 transactions from CO are pending settlement beyond the expected 8-day window. Total amount at risk: $34,200.',
    country: 'CO',
    detectedAt: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString(), // 8 hours ago
    metric: 23,
    threshold: 10,
  },
  {
    id: 'alert-004',
    type: 'high_discrepancy',
    severity: 'warning',
    title: 'High Discrepancy Rate - Mexico Processing Fees',
    description:
      'Processing fee discrepancies for MX credit card transactions are 18% above normal levels this week. Review fee schedule with processor.',
    country: 'MX',
    detectedAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(), // 12 hours ago
    metric: 18,
    threshold: 10,
  },
  {
    id: 'alert-005',
    type: 'settlement_delay',
    severity: 'warning',
    title: 'Unprocessed Refunds Accumulating',
    description:
      '8 refund requests older than 5 business days remain unprocessed across PE and CL. Total pending refund amount: $4,120.',
    country: null,
    detectedAt: new Date(Date.now() - 18 * 60 * 60 * 1000).toISOString(), // 18 hours ago
    metric: 8,
    threshold: 5,
  },
];
