import { useEffect, useRef } from 'react';
import {
  X,
  CreditCard,
  CheckCircle2,
  RotateCcw,
  AlertTriangle,
  Clock,
  ArrowDown,
  ArrowRight,
  User,
  Mail,
  MapPin,
  Shield,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatCurrency, formatUSD, formatPercent } from '@/lib/currency';
import { format, parseISO } from 'date-fns';
import {
  COUNTRY_CONFIGS,
  TRANSACTION_STATUS_LABELS,
  MATCH_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
} from '@/data/constants';
import {
  DISCREPANCY_REASON_LABELS,
} from '@/lib/reconciliation';
import type { Transaction, TransactionStatus, MatchStatus } from '@/types';

interface TransactionDetailProps {
  transaction: Transaction | null;
  onClose: () => void;
  isOpen: boolean;
}

const STATUS_STYLES: Record<TransactionStatus, string> = {
  authorized: 'bg-blue-50 text-blue-700',
  settled: 'bg-green-50 text-green-700',
  refunded: 'bg-purple-50 text-purple-700',
  partially_refunded: 'bg-orange-50 text-orange-700',
  disputed: 'bg-amber-50 text-amber-700',
  chargeback: 'bg-red-50 text-red-700',
};

const MATCH_STYLES: Record<MatchStatus, string> = {
  match: 'bg-green-50 text-green-700',
  discrepancy: 'bg-red-50 text-red-700',
  pending: 'bg-amber-50 text-amber-700',
};

// ============================================================
// Amount Flow Section
// ============================================================

function AmountFlowSection({ tx }: { tx: Transaction }) {
  const afterFees = tx.authorizedAmount - tx.processingFeeTotal;
  const afterConversion = afterFees * tx.exchangeRateAtAuth;
  const hasDiscrepancy = tx.discrepancyAmount > 0 && tx.actualSettledAmount !== null;

  const steps = [
    {
      label: 'Authorized Amount',
      amount: formatCurrency(tx.authorizedAmount, tx.currency),
      sublabel: `in ${tx.currency}`,
      highlight: false,
    },
    {
      label: 'Processing Fee',
      amount: `-${formatCurrency(tx.processingFeeTotal, tx.currency)}`,
      sublabel: `${formatPercent(tx.processingFeeRate)} + ${formatCurrency(tx.processingFeeFixed, tx.currency)} fixed`,
      highlight: false,
    },
    {
      label: 'After Fees',
      amount: formatCurrency(afterFees, tx.currency),
      sublabel: `in ${tx.currency}`,
      highlight: false,
    },
    {
      label: 'Currency Conversion',
      amount: formatUSD(afterConversion),
      sublabel: `Rate: 1 ${tx.currency} = ${tx.exchangeRateAtAuth} USD`,
      highlight: false,
    },
    {
      label: 'Expected Settlement',
      amount: formatUSD(tx.expectedSettlementAmount),
      sublabel: 'in USD',
      highlight: false,
    },
  ];

  // Refund deductions (processed refunds)
  const processedRefunds = tx.refunds.filter((r) => r.status === 'processed');
  if (processedRefunds.length > 0) {
    const totalRefunded = processedRefunds.reduce((sum, r) => sum + r.amount, 0);
    const refundCurrency = processedRefunds[0].currency;
    steps.push({
      label: 'Refund Deducted',
      amount: `-${formatCurrency(totalRefunded, refundCurrency)}`,
      sublabel: `${processedRefunds.length} refund${processedRefunds.length > 1 ? 's' : ''} processed`,
      highlight: false,
    });
  }

  // Chargeback deductions
  if (tx.chargebacks.length > 0) {
    const totalChargeback = tx.chargebacks.reduce((sum, cb) => sum + cb.amount, 0);
    const cbCurrency = tx.chargebacks[0].currency;
    steps.push({
      label: 'Chargeback',
      amount: `-${formatCurrency(totalChargeback, cbCurrency)}`,
      sublabel: `${tx.chargebacks.length} chargeback${tx.chargebacks.length > 1 ? 's' : ''} filed`,
      highlight: true,
    });
  }

  if (tx.actualSettledAmount !== null) {
    steps.push({
      label: 'Actual Settled',
      amount: formatUSD(tx.actualSettledAmount),
      sublabel: tx.settledAt ? `Settled ${format(parseISO(tx.settledAt), 'MMM dd, yyyy')}` : 'in USD',
      highlight: hasDiscrepancy,
    });
  }

  return (
    <div className="space-y-1">
      <h3 className="text-sm font-semibold text-foreground mb-3">Amount Flow</h3>
      <div className="space-y-0">
        {steps.map((step, i) => (
          <div key={step.label}>
            <div
              className={cn(
                'flex items-center justify-between px-3 py-2.5 rounded-lg',
                step.highlight ? 'bg-red-50 border border-red-200' : 'bg-secondary/50'
              )}
            >
              <div>
                <p className={cn('text-sm font-medium', step.highlight ? 'text-red-700' : 'text-foreground')}>
                  {step.label}
                </p>
                <p className="text-xs text-muted-foreground">{step.sublabel}</p>
              </div>
              <span
                className={cn(
                  'text-sm font-semibold tabular-nums',
                  step.amount.startsWith('-') ? 'text-red-600' : step.highlight ? 'text-red-700' : 'text-foreground'
                )}
              >
                {step.amount}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div className="flex justify-center py-0.5">
                <ArrowDown className="w-3.5 h-3.5 text-muted-foreground/40" />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Discrepancy gap */}
      {hasDiscrepancy && (
        <div className="mt-3 flex items-center justify-between px-3 py-2.5 rounded-lg bg-red-100 border border-red-300">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600" />
            <span className="text-sm font-semibold text-red-700">Discrepancy</span>
          </div>
          <span className="text-sm font-bold tabular-nums text-red-700">
            -{formatUSD(tx.discrepancyAmount)}
          </span>
        </div>
      )}
    </div>
  );
}

// ============================================================
// Timeline Section
// ============================================================

function TimelineSection({ tx }: { tx: Transaction }) {
  const events: {
    icon: React.ReactNode;
    title: string;
    date: string;
    detail: string;
    color: string;
  }[] = [];

  // Authorization
  events.push({
    icon: <CreditCard className="w-4 h-4" />,
    title: 'Authorized',
    date: format(parseISO(tx.authorizedAt), 'MMM dd, yyyy HH:mm'),
    detail: `${formatCurrency(tx.authorizedAmount, tx.currency)} via ${PAYMENT_METHOD_LABELS[tx.paymentMethod]}`,
    color: 'text-blue-600 bg-blue-100',
  });

  // Settlement
  if (tx.settledAt) {
    events.push({
      icon: <CheckCircle2 className="w-4 h-4" />,
      title: 'Settled',
      date: format(parseISO(tx.settledAt), 'MMM dd, yyyy HH:mm'),
      detail: tx.actualSettledAmount !== null ? formatUSD(tx.actualSettledAmount) : '--',
      color: 'text-green-600 bg-green-100',
    });
  }

  // Refunds
  for (const refund of tx.refunds) {
    events.push({
      icon: <RotateCcw className="w-4 h-4" />,
      title: `Refund ${refund.type === 'full' ? '(Full)' : '(Partial)'} - ${refund.status}`,
      date: refund.processedAt
        ? format(parseISO(refund.processedAt), 'MMM dd, yyyy HH:mm')
        : `Requested ${format(parseISO(refund.requestedAt), 'MMM dd, yyyy HH:mm')}`,
      detail: `${formatCurrency(refund.amount, refund.currency)} — ${refund.reason}`,
      color: refund.status === 'processed' ? 'text-purple-600 bg-purple-100' : 'text-amber-600 bg-amber-100',
    });
  }

  // Chargebacks
  for (const cb of tx.chargebacks) {
    events.push({
      icon: <Shield className="w-4 h-4" />,
      title: `Chargeback - ${cb.status}`,
      date: cb.resolvedAt
        ? format(parseISO(cb.resolvedAt), 'MMM dd, yyyy HH:mm')
        : format(parseISO(cb.disputedAt), 'MMM dd, yyyy HH:mm'),
      detail: `${formatCurrency(cb.amount, cb.currency)} — ${cb.reason}`,
      color: cb.status === 'lost' ? 'text-red-600 bg-red-100' : cb.status === 'won' ? 'text-green-600 bg-green-100' : 'text-amber-600 bg-amber-100',
    });
  }

  return (
    <div>
      <h3 className="text-sm font-semibold text-foreground mb-3">Timeline</h3>
      <div className="relative">
        {/* Vertical line */}
        <div className="absolute left-4 top-4 bottom-4 w-px bg-border" />

        <div className="space-y-4">
          {events.map((event, i) => (
            <div key={i} className="relative flex gap-3 pl-1">
              {/* Icon node */}
              <div
                className={cn(
                  'relative z-10 flex items-center justify-center w-8 h-8 rounded-full shrink-0',
                  event.color
                )}
              >
                {event.icon}
              </div>
              {/* Content */}
              <div className="flex-1 pt-0.5">
                <p className="text-sm font-medium text-foreground">{event.title}</p>
                <p className="text-xs text-muted-foreground">{event.date}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{event.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// Discrepancy Explanation
// ============================================================

function DiscrepancyExplanation({ tx }: { tx: Transaction }) {
  if (tx.matchStatus !== 'discrepancy' || tx.discrepancyReasons.length === 0) return null;

  const perReasonAmount = tx.discrepancyAmount / tx.discrepancyReasons.length;

  return (
    <div>
      <h3 className="text-sm font-semibold text-foreground mb-3">Discrepancy Explanation</h3>
      <div className="rounded-lg border border-red-200 bg-red-50/50 p-4">
        <p className="text-sm text-foreground mb-3">
          This transaction has a{' '}
          <span className="font-semibold text-red-600">{formatUSD(tx.discrepancyAmount)}</span>{' '}
          discrepancy because:
        </p>
        <ul className="space-y-2">
          {tx.discrepancyReasons.map((reason) => {
            let explanation = '';
            switch (reason) {
              case 'currency_fluctuation': {
                if (tx.exchangeRateAtSettlement !== null) {
                  const pctChange = Math.abs(
                    ((tx.exchangeRateAtSettlement - tx.exchangeRateAtAuth) / tx.exchangeRateAtAuth) * 100
                  );
                  explanation = `Exchange rate changed by ${pctChange.toFixed(1)}% between authorization and settlement`;
                } else {
                  explanation = 'Exchange rate fluctuated between authorization and settlement';
                }
                break;
              }
              case 'processing_fees':
                explanation = `Processing fee of ${formatPercent(tx.processingFeeRate)} + ${formatCurrency(tx.processingFeeFixed, tx.currency)} fixed`;
                break;
              case 'unprocessed_refund': {
                const pendingRefunds = tx.refunds.filter((r) => r.status === 'pending');
                if (pendingRefunds.length > 0) {
                  explanation = pendingRefunds
                    .map(
                      (r) =>
                        `${r.type === 'partial' ? 'Partial refund' : 'Refund'} of ${formatCurrency(r.amount, r.currency)} not yet processed (requested ${format(parseISO(r.requestedAt), 'MMM dd, yyyy')})`
                    )
                    .join('; ');
                } else {
                  explanation = 'Refund has not yet been fully processed';
                }
                break;
              }
              case 'chargeback': {
                if (tx.chargebacks.length > 0) {
                  explanation = tx.chargebacks
                    .map(
                      (cb) =>
                        `A chargeback of ${formatCurrency(cb.amount, cb.currency)} was filed for '${cb.reason}'`
                    )
                    .join('; ');
                } else {
                  explanation = 'A chargeback was filed against this transaction';
                }
                break;
              }
              case 'settlement_delay':
                explanation = 'Settlement is delayed beyond the expected timeframe';
                break;
              case 'partial_refund_pending': {
                const partialPending = tx.refunds.filter(
                  (r) => r.type === 'partial' && r.status === 'pending'
                );
                if (partialPending.length > 0) {
                  explanation = partialPending
                    .map(
                      (r) =>
                        `Partial refund of ${formatCurrency(r.amount, r.currency)} is still pending processing (requested ${format(parseISO(r.requestedAt), 'MMM dd, yyyy')})`
                    )
                    .join('; ');
                } else {
                  explanation = 'A partial refund is still pending processing';
                }
                break;
              }
            }

            return (
              <li key={reason} className="flex items-start gap-2">
                <ArrowRight className="w-3.5 h-3.5 mt-0.5 text-red-500 shrink-0" />
                <div className="flex-1 text-sm">
                  <span className="text-foreground">{explanation}</span>
                  <span className="text-red-600 font-medium ml-1">
                    (-{formatUSD(Math.round(perReasonAmount * 100) / 100)})
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

// ============================================================
// Refunds & Chargebacks Section
// ============================================================

function RefundsAndChargebacksSection({ tx }: { tx: Transaction }) {
  if (tx.refunds.length === 0 && tx.chargebacks.length === 0) return null;

  return (
    <div className="space-y-4">
      {tx.refunds.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-foreground mb-3">Refunds</h3>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-secondary/50 border-b border-border">
                  <th className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground">ID</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground">Amount</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground">Type</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground">Status</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground">Requested</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground">Processed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tx.refunds.map((refund) => (
                  <tr key={refund.id} className="hover:bg-secondary/30">
                    <td className="px-3 py-2 font-mono text-xs">{refund.id}</td>
                    <td className="px-3 py-2 tabular-nums">{formatCurrency(refund.amount, refund.currency)}</td>
                    <td className="px-3 py-2 capitalize">{refund.type}</td>
                    <td className="px-3 py-2">
                      <span
                        className={cn(
                          'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
                          refund.status === 'processed'
                            ? 'bg-green-50 text-green-700'
                            : 'bg-amber-50 text-amber-700'
                        )}
                      >
                        {refund.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground text-xs">
                      {format(parseISO(refund.requestedAt), 'MMM dd, yyyy')}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground text-xs">
                      {refund.processedAt ? format(parseISO(refund.processedAt), 'MMM dd, yyyy') : '--'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tx.chargebacks.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold text-foreground mb-3">Chargebacks</h3>
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-secondary/50 border-b border-border">
                  <th className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground">ID</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground">Amount</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground">Status</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground">Reason</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground">Disputed</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold text-muted-foreground">Resolved</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tx.chargebacks.map((cb) => (
                  <tr key={cb.id} className="hover:bg-secondary/30">
                    <td className="px-3 py-2 font-mono text-xs">{cb.id}</td>
                    <td className="px-3 py-2 tabular-nums">{formatCurrency(cb.amount, cb.currency)}</td>
                    <td className="px-3 py-2">
                      <span
                        className={cn(
                          'inline-flex rounded-full px-2 py-0.5 text-xs font-medium',
                          cb.status === 'won'
                            ? 'bg-green-50 text-green-700'
                            : cb.status === 'lost'
                            ? 'bg-red-50 text-red-700'
                            : 'bg-amber-50 text-amber-700'
                        )}
                      >
                        {cb.status}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-muted-foreground max-w-[200px] truncate">{cb.reason}</td>
                    <td className="px-3 py-2 text-muted-foreground text-xs">
                      {format(parseISO(cb.disputedAt), 'MMM dd, yyyy')}
                    </td>
                    <td className="px-3 py-2 text-muted-foreground text-xs">
                      {cb.resolvedAt ? format(parseISO(cb.resolvedAt), 'MMM dd, yyyy') : '--'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================
// Main TransactionDetail Component
// ============================================================

export function TransactionDetail({ transaction, onClose, isOpen }: TransactionDetailProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      return () => document.removeEventListener('keydown', handleKeyDown);
    }
  }, [isOpen, onClose]);

  // Prevent scroll on body when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = '';
      };
    }
  }, [isOpen]);

  if (!transaction) return null;

  const tx = transaction;
  const country = COUNTRY_CONFIGS[tx.country];

  return (
    <>
      {/* Backdrop */}
      <div
        className={cn(
          'fixed inset-0 z-40 bg-black/30 transition-opacity duration-300',
          isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        )}
        onClick={onClose}
      />

      {/* Panel */}
      <div
        ref={panelRef}
        className={cn(
          'fixed top-0 right-0 z-50 h-full w-full max-w-xl bg-white border-l border-border shadow-2xl overflow-y-auto transition-transform duration-300 ease-in-out',
          isOpen ? 'translate-x-0' : 'translate-x-full'
        )}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white border-b border-border px-6 py-4">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h2 className="text-lg font-bold text-foreground font-mono">{tx.id}</h2>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium',
                    STATUS_STYLES[tx.status]
                  )}
                >
                  {TRANSACTION_STATUS_LABELS[tx.status]}
                </span>
                <span
                  className={cn(
                    'inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium',
                    MATCH_STYLES[tx.matchStatus]
                  )}
                >
                  {MATCH_STATUS_LABELS[tx.matchStatus]}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-6">
          {/* Customer Info */}
          <div>
            <h3 className="text-sm font-semibold text-foreground mb-3">Customer Information</h3>
            <div className="bg-secondary/50 rounded-lg p-4 space-y-2.5">
              <div className="flex items-center gap-3">
                <User className="w-4 h-4 text-muted-foreground shrink-0" />
                <span className="text-sm text-foreground">{tx.customerName}</span>
              </div>
              <div className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-muted-foreground shrink-0" />
                <span className="text-sm text-muted-foreground">{tx.customerEmail}</span>
              </div>
              <div className="flex items-center gap-3">
                <MapPin className="w-4 h-4 text-muted-foreground shrink-0" />
                <span className="text-sm text-foreground">
                  {country.flag} {country.name} ({tx.country})
                </span>
              </div>
              <div className="flex items-center gap-3">
                <CreditCard className="w-4 h-4 text-muted-foreground shrink-0" />
                <span className="text-sm text-muted-foreground">
                  {PAYMENT_METHOD_LABELS[tx.paymentMethod]} &middot; {tx.currency} {'\u2192'} {tx.settlementCurrency}
                </span>
              </div>
            </div>
          </div>

          {/* Amount Flow */}
          <AmountFlowSection tx={tx} />

          {/* Timeline */}
          <TimelineSection tx={tx} />

          {/* Discrepancy Explanation */}
          <DiscrepancyExplanation tx={tx} />

          {/* Refunds & Chargebacks */}
          <RefundsAndChargebacksSection tx={tx} />
        </div>
      </div>
    </>
  );
}
