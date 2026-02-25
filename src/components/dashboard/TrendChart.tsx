import {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';
import type { DailyTrendPoint } from '@/types';
import { format, parseISO } from 'date-fns';
import { formatUSD, formatCompactNumber } from '@/lib/currency';

interface TrendChartProps {
  data: DailyTrendPoint[];
}

export function TrendChart({ data }: TrendChartProps) {
  return (
    <div className="bg-white rounded-xl border border-border shadow-sm p-6">
      <h3 className="text-lg font-semibold text-foreground mb-4">Daily Discrepancy Trend</h3>

      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="discrepancyGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6d28d9" stopOpacity={0.2} />
                <stop offset="95%" stopColor="#6d28d9" stopOpacity={0} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />

            <XAxis
              dataKey="date"
              tickFormatter={(value: string) => {
                try {
                  return format(parseISO(value), 'MMM d');
                } catch {
                  return value;
                }
              }}
              tick={{ fontSize: 12, fill: '#64748b' }}
              axisLine={false}
              tickLine={false}
              interval="preserveStartEnd"
              minTickGap={40}
            />

            <YAxis
              yAxisId="amount"
              tickFormatter={(value: number) => `$${formatCompactNumber(value)}`}
              tick={{ fontSize: 12, fill: '#64748b' }}
              axisLine={false}
              tickLine={false}
              width={70}
            />

            <YAxis
              yAxisId="count"
              orientation="right"
              tickFormatter={(value: number) => value.toString()}
              tick={{ fontSize: 12, fill: '#64748b' }}
              axisLine={false}
              tickLine={false}
              width={40}
            />

            <Tooltip content={<CustomTooltip />} />

            <Legend
              verticalAlign="top"
              height={36}
              formatter={(value: string) => (
                <span className="text-xs text-muted-foreground">{value}</span>
              )}
            />

            <Area
              yAxisId="amount"
              type="monotone"
              dataKey="discrepancyAmount"
              name="Discrepancy Amount"
              stroke="#6d28d9"
              strokeWidth={2}
              fill="url(#discrepancyGradient)"
              dot={false}
              activeDot={{ r: 4, fill: '#6d28d9', stroke: '#fff', strokeWidth: 2 }}
            />

            <Line
              yAxisId="count"
              type="monotone"
              dataKey="discrepancyCount"
              name="Discrepancy Count"
              stroke="#ef4444"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, fill: '#ef4444', stroke: '#fff', strokeWidth: 2 }}
              strokeDasharray="4 4"
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ============================================================
// Custom Tooltip
// ============================================================

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ dataKey: string; value: number; color: string }>;
  label?: string;
}) {
  if (!active || !payload?.length || !label) return null;

  let formattedDate: string;
  try {
    formattedDate = format(parseISO(label), 'MMM d, yyyy');
  } catch {
    formattedDate = label;
  }

  return (
    <div className="bg-foreground text-white px-4 py-3 rounded-lg shadow-lg text-sm">
      <p className="font-medium mb-2">{formattedDate}</p>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
          <span className="text-white/70">
            {entry.dataKey === 'discrepancyAmount' ? 'Amount' : 'Count'}:
          </span>
          <span className="font-medium">
            {entry.dataKey === 'discrepancyAmount' ? formatUSD(entry.value) : entry.value}
          </span>
        </div>
      ))}
    </div>
  );
}
