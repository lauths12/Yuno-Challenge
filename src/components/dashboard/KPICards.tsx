import { Activity, AlertTriangle, DollarSign, CheckCircle, TrendingUp, TrendingDown } from 'lucide-react';
import type { ReconciliationSummary } from '@/types';
import { formatUSD, formatPercent, formatCompactNumber } from '@/lib/currency';
import { cn } from '@/lib/utils';

interface KPICardsProps {
  summary: ReconciliationSummary;
}

interface KPICardData {
  label: string;
  value: string;
  subValue?: string;
  icon: React.ReactNode;
  iconBg: string;
  trend: { value: number; label: string };
  accent?: string;
}

export function KPICards({ summary }: KPICardsProps) {
  const discrepancyPercent = summary.totalDiscrepancies / summary.totalTransactions;
  const isHighDiscrepancy = discrepancyPercent > 0.05;

  const cards: KPICardData[] = [
    {
      label: 'Total Transactions',
      value: formatCompactNumber(summary.totalTransactions),
      subValue: `${formatUSD(summary.totalSettledAmount)} settled`,
      icon: <Activity className="w-5 h-5 text-primary" />,
      iconBg: 'bg-primary/10',
      trend: { value: 4.2, label: 'vs last period' },
    },
    {
      label: 'Discrepancies Found',
      value: summary.totalDiscrepancies.toString(),
      subValue: `${formatPercent(discrepancyPercent)} of total`,
      icon: <AlertTriangle className="w-5 h-5 text-warning" />,
      iconBg: isHighDiscrepancy ? 'bg-danger/10' : 'bg-warning/10',
      trend: { value: -2.1, label: 'vs last period' },
      accent: isHighDiscrepancy ? 'text-danger' : undefined,
    },
    {
      label: 'Total Discrepancy Amount',
      value: formatUSD(summary.totalDiscrepancyAmount),
      subValue: `${formatPercent(summary.totalDiscrepancyAmount / summary.totalSettledAmount)} of settled`,
      icon: <DollarSign className="w-5 h-5 text-danger" />,
      iconBg: 'bg-danger/10',
      trend: { value: -8.3, label: 'vs last period' },
      accent: 'text-danger',
    },
    {
      label: 'Reconciliation Rate',
      value: formatPercent(summary.reconciliationRate),
      subValue: rateLabel(summary.reconciliationRate),
      icon: <CheckCircle className={cn('w-5 h-5', rateColor(summary.reconciliationRate))} />,
      iconBg: rateIconBg(summary.reconciliationRate),
      trend: { value: 1.5, label: 'vs last period' },
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
      {cards.map((card) => (
        <div
          key={card.label}
          className="bg-white rounded-xl border border-border shadow-sm p-6 flex flex-col gap-4"
        >
          <div className="flex items-center justify-between">
            <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center', card.iconBg)}>
              {card.icon}
            </div>
            <TrendBadge value={card.trend.value} />
          </div>

          <div>
            <p className={cn('text-2xl font-bold tracking-tight', card.accent || 'text-foreground')}>
              {card.value}
            </p>
            <p className="text-sm text-muted-foreground mt-0.5">{card.label}</p>
          </div>

          {card.subValue && (
            <p className="text-xs text-muted-foreground border-t border-border pt-3 -mb-1">
              {card.subValue}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

// ============================================================
// Helpers
// ============================================================

function TrendBadge({ value }: { value: number }) {
  const isPositive = value >= 0;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full',
        isPositive ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'
      )}
    >
      {isPositive ? (
        <TrendingUp className="w-3 h-3" />
      ) : (
        <TrendingDown className="w-3 h-3" />
      )}
      {isPositive ? '+' : ''}
      {value.toFixed(1)}%
    </span>
  );
}

function rateColor(rate: number): string {
  if (rate >= 0.95) return 'text-success';
  if (rate >= 0.9) return 'text-warning';
  return 'text-danger';
}

function rateIconBg(rate: number): string {
  if (rate >= 0.95) return 'bg-success/10';
  if (rate >= 0.9) return 'bg-warning/10';
  return 'bg-danger/10';
}

function rateLabel(rate: number): string {
  if (rate >= 0.95) return 'Excellent';
  if (rate >= 0.9) return 'Needs attention';
  return 'Critical - review immediately';
}
