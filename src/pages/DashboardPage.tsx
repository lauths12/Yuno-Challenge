import { useState, useMemo } from 'react';
import { subDays, isWithinInterval, parseISO, differenceInDays } from 'date-fns';
import { useTransactions, useAnomalyAlerts } from '@/data/hooks';
import { calculateReconciliationSummary } from '@/lib/reconciliation';
import { exportSummaryToCSV } from '@/lib/export';
import { KPICards } from '@/components/dashboard/KPICards';
import { DiscrepancyCauseChart } from '@/components/dashboard/DiscrepancyCauseChart';
import { TrendChart } from '@/components/dashboard/TrendChart';
import { CountryBreakdown } from '@/components/dashboard/CountryBreakdown';
import { AnomalyAlerts } from '@/components/dashboard/AnomalyAlerts';
import { DateRangeSelector } from '@/components/dashboard/DateRangeSelector';
import { Download, Loader2 } from 'lucide-react';

export function DashboardPage() {
  const [dateRange, setDateRange] = useState<{ from: Date; to: Date }>({
    from: subDays(new Date(), 60),
    to: new Date(),
  });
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
  const summary = useMemo(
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
