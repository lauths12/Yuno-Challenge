import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { subDays, isWithinInterval, parseISO, format, differenceInDays } from 'date-fns';
import type { ReconciliationSummary, DailyTrendPoint, DiscrepancyReason, Country } from '@/types';
import { useTransactions, useAnomalyAlerts } from '@/data/hooks';
import { calculateReconciliationSummary } from '@/lib/reconciliation';
import { exportSummaryToCSV } from '@/lib/export';
import { KPICards } from '@/components/dashboard/KPICards';
import { DiscrepancyCauseChart } from '@/components/dashboard/DiscrepancyCauseChart';
import { TrendChart } from '@/components/dashboard/TrendChart';
import { CountryBreakdown } from '@/components/dashboard/CountryBreakdown';
import { AnomalyAlerts } from '@/components/dashboard/AnomalyAlerts';
import { DateRangeSelector } from '@/components/dashboard/DateRangeSelector';
import { cn } from '@/lib/utils';
import { Radio, Download, Loader2 } from 'lucide-react';

// ============================================================
// Live Mode Simulation Helpers
// ============================================================

function generateLiveTransaction(summary: ReconciliationSummary): ReconciliationSummary {
  const isDiscrepancy = Math.random() < 0.035;
  const amount = 800 + Math.random() * 4200;
  const discrepancyAmount = isDiscrepancy ? 50 + Math.random() * 500 : 0;

  const reasons = Object.keys(summary.discrepancyByReason) as DiscrepancyReason[];
  const countries = Object.keys(summary.discrepancyByCountry) as Country[];
  const randomReason = reasons[Math.floor(Math.random() * reasons.length)];
  const randomCountry = countries[Math.floor(Math.random() * countries.length)];

  const newByReason = { ...summary.discrepancyByReason };
  const newByCountry = { ...summary.discrepancyByCountry };

  if (isDiscrepancy) {
    newByReason[randomReason] = Math.round((newByReason[randomReason] + discrepancyAmount) * 100) / 100;
    newByCountry[randomCountry] = Math.round((newByCountry[randomCountry] + discrepancyAmount) * 100) / 100;
  }

  // Append or update today's data point in dailyTrend
  const todayKey = format(new Date(), 'yyyy-MM-dd');
  const updatedTrend = [...summary.dailyTrend];
  const todayIndex = updatedTrend.findIndex((p) => p.date === todayKey);

  const trendDelta: DailyTrendPoint = {
    date: todayKey,
    matchCount: isDiscrepancy ? 0 : 1,
    discrepancyCount: isDiscrepancy ? 1 : 0,
    discrepancyAmount: Math.round(discrepancyAmount * 100) / 100,
    totalAmount: Math.round(amount * 100) / 100,
  };

  if (todayIndex >= 0) {
    const existing = updatedTrend[todayIndex];
    updatedTrend[todayIndex] = {
      date: todayKey,
      matchCount: existing.matchCount + trendDelta.matchCount,
      discrepancyCount: existing.discrepancyCount + trendDelta.discrepancyCount,
      discrepancyAmount: Math.round((existing.discrepancyAmount + trendDelta.discrepancyAmount) * 100) / 100,
      totalAmount: Math.round((existing.totalAmount + trendDelta.totalAmount) * 100) / 100,
    };
  } else {
    updatedTrend.push(trendDelta);
  }

  return {
    ...summary,
    totalTransactions: summary.totalTransactions + 1,
    totalDiscrepancies: summary.totalDiscrepancies + (isDiscrepancy ? 1 : 0),
    totalDiscrepancyAmount: Math.round((summary.totalDiscrepancyAmount + discrepancyAmount) * 100) / 100,
    totalSettledAmount: Math.round((summary.totalSettledAmount + amount) * 100) / 100,
    reconciliationRate:
      (summary.totalTransactions - summary.totalDiscrepancies - (isDiscrepancy ? 1 : 0)) /
      (summary.totalTransactions + 1),
    discrepancyByReason: newByReason,
    discrepancyByCountry: newByCountry,
    dailyTrend: updatedTrend,
  };
}

// ============================================================
// Dashboard Page
// ============================================================

export function DashboardPage() {
  const [dateRange, setDateRange] = useState<{ from: Date; to: Date }>({
    from: subDays(new Date(), 60),
    to: new Date(),
  });
  const [liveMode, setLiveMode] = useState(false);

  // Use real generated data
  const { transactions, isLoading } = useTransactions();

  // Anomaly alerts always use ALL transactions (pattern detection, not time-filtered)
  const alerts = useAnomalyAlerts(transactions);

  // Filter transactions by selected date range
  const dateFilteredTransactions = useMemo(
    () =>
      transactions.filter((tx) => {
        try {
          const txDate = parseISO(tx.authorizedAt);
          return isWithinInterval(txDate, { start: dateRange.from, end: dateRange.to });
        } catch {
          return false;
        }
      }),
    [transactions, dateRange]
  );

  // Compute summary from date-filtered transactions
  const baseSummary = useMemo(
    () => calculateReconciliationSummary(dateFilteredTransactions),
    [dateFilteredTransactions]
  );

  // Compute previous period summary for KPI trend badges
  const previousSummary = useMemo(() => {
    const rangeDays = differenceInDays(dateRange.to, dateRange.from);
    const prevFrom = subDays(dateRange.from, rangeDays);
    const prevTo = dateRange.from;

    const prevTransactions = transactions.filter((tx) => {
      try {
        const txDate = parseISO(tx.authorizedAt);
        return isWithinInterval(txDate, { start: prevFrom, end: prevTo });
      } catch {
        return false;
      }
    });

    if (prevTransactions.length === 0) return null;
    return calculateReconciliationSummary(prevTransactions);
  }, [transactions, dateRange]);

  const [liveSummary, setLiveSummary] = useState<ReconciliationSummary | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // The displayed summary: either live (if live mode on) or date-filtered computed
  const summary = liveSummary ?? baseSummary;

  // Live mode simulation
  const tick = useCallback(() => {
    setLiveSummary((prev) => generateLiveTransaction(prev ?? baseSummary));
  }, [baseSummary]);

  useEffect(() => {
    if (liveMode) {
      setLiveSummary(baseSummary);
      intervalRef.current = setInterval(tick, 2000 + Math.random() * 1000);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      setLiveSummary(null);
    }
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [liveMode, tick, baseSummary]);

  const handleToggleLive = () => {
    setLiveMode((prev) => !prev);
  };

  const handleExportSummary = () => {
    exportSummaryToCSV(summary);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-primary animate-spin" />
          <p className="text-sm text-muted-foreground">Computing reconciliation summary...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-[1600px]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Reconciliation Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Monitor transactions, discrepancies, and anomalies across LATAM
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Export Summary */}
          <button
            type="button"
            onClick={handleExportSummary}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-border bg-white text-sm font-medium text-foreground hover:bg-secondary transition-colors shadow-sm"
          >
            <Download className="w-4 h-4" />
            Export Report
          </button>

          {/* Live Mode Toggle */}
          <button
            onClick={handleToggleLive}
            className={cn(
              'inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-all',
              liveMode
                ? 'bg-success text-white shadow-md shadow-success/25'
                : 'bg-muted text-muted-foreground hover:bg-secondary hover:text-secondary-foreground'
            )}
          >
            <span className="relative flex h-2.5 w-2.5">
              {liveMode && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
              )}
              <span
                className={cn(
                  'relative inline-flex rounded-full h-2.5 w-2.5',
                  liveMode ? 'bg-white' : 'bg-muted-foreground/50'
                )}
              />
            </span>
            <Radio className="w-3.5 h-3.5" />
            Live Mode
          </button>
        </div>
      </div>

      {/* Date Range Selector */}
      <DateRangeSelector value={dateRange} onChange={setDateRange} />

      {/* KPI Cards */}
      <KPICards summary={summary} previousSummary={previousSummary} />

      {/* Row 2: Trend Chart + Anomaly Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2">
          <TrendChart data={summary.dailyTrend} />
        </div>
        <div className="xl:col-span-1">
          <AnomalyAlerts alerts={alerts} />
        </div>
      </div>

      {/* Row 3: Discrepancy Cause + Country Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <DiscrepancyCauseChart data={summary.discrepancyByReason} />
        <CountryBreakdown data={summary.discrepancyByCountry} />
      </div>
    </div>
  );
}
