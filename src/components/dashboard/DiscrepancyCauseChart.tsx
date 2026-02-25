import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import type { DiscrepancyReason } from '@/types';
import { DISCREPANCY_REASON_LABELS, DISCREPANCY_REASON_COLORS } from '@/lib/reconciliation';
import { formatUSD } from '@/lib/currency';

interface DiscrepancyCauseChartProps {
  data: Record<DiscrepancyReason, number>;
}

interface ChartDataItem {
  reason: DiscrepancyReason;
  label: string;
  value: number;
  color: string;
}

export function DiscrepancyCauseChart({ data }: DiscrepancyCauseChartProps) {
  const total = Object.values(data).reduce((sum, v) => sum + v, 0);

  const chartData: ChartDataItem[] = (Object.entries(data) as [DiscrepancyReason, number][])
    .map(([reason, value]) => ({
      reason,
      label: DISCREPANCY_REASON_LABELS[reason],
      value,
      color: DISCREPANCY_REASON_COLORS[reason],
    }))
    .sort((a, b) => b.value - a.value);

  return (
    <div className="bg-white rounded-xl border border-border shadow-sm p-6">
      <h3 className="text-lg font-semibold text-foreground mb-4">Discrepancy by Cause</h3>

      <div className="flex flex-col lg:flex-row items-center gap-6">
        {/* Donut Chart */}
        <div className="relative w-64 h-64 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                innerRadius={70}
                outerRadius={110}
                dataKey="value"
                nameKey="label"
                strokeWidth={2}
                stroke="#fff"
              >
                {chartData.map((entry) => (
                  <Cell key={entry.reason} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          {/* Center text */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-xs text-muted-foreground">Total</span>
            <span className="text-lg font-bold text-foreground">{formatUSD(total)}</span>
          </div>
        </div>

        {/* Legend */}
        <div className="flex-1 w-full space-y-3">
          {chartData.map((item) => {
            const pct = total > 0 ? ((item.value / total) * 100).toFixed(1) : '0.0';
            return (
              <div key={item.reason} className="flex items-center gap-3">
                <div
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm text-foreground truncate">{item.label}</span>
                    <span className="text-sm font-medium text-foreground tabular-nums">
                      {formatUSD(item.value)}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </div>
                <span className="text-xs text-muted-foreground w-12 text-right tabular-nums">
                  {pct}%
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// Custom Tooltip
// ============================================================

function CustomTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: ChartDataItem }> }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;

  return (
    <div className="bg-foreground text-white px-3 py-2 rounded-lg shadow-lg text-sm">
      <p className="font-medium">{item.label}</p>
      <p className="text-white/80">{formatUSD(item.value)}</p>
    </div>
  );
}
