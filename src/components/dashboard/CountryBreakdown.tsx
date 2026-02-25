import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import type { Country } from '@/types';
import { COUNTRY_CONFIGS } from '@/data/constants';
import { formatUSD, formatPercent } from '@/lib/currency';

interface CountryBreakdownProps {
  data: Record<Country, number>;
}

interface CountryDataItem {
  code: Country;
  name: string;
  flag: string;
  amount: number;
  pct: number;
}

const BAR_COLORS = [
  '#6d28d9', // primary
  '#7c3aed',
  '#8b5cf6',
  '#a78bfa',
  '#c4b5fd',
  '#ddd6fe',
];

export function CountryBreakdown({ data }: CountryBreakdownProps) {
  const total = Object.values(data).reduce((sum, v) => sum + v, 0);

  const chartData: CountryDataItem[] = (Object.entries(data) as [Country, number][])
    .map(([code, amount]) => ({
      code,
      name: COUNTRY_CONFIGS[code].name,
      flag: COUNTRY_CONFIGS[code].flag,
      amount,
      pct: total > 0 ? amount / total : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  return (
    <div className="bg-white rounded-xl border border-border shadow-sm p-6">
      <h3 className="text-lg font-semibold text-foreground mb-4">Discrepancies by Country</h3>

      {/* Horizontal Bar Chart */}
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 0, right: 10, left: 0, bottom: 0 }}
          >
            <XAxis
              type="number"
              tickFormatter={(value: number) => `$${(value / 1000).toFixed(0)}K`}
              tick={{ fontSize: 12, fill: '#64748b' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="name"
              tick={(props: Record<string, unknown>) => {
                const x = Number(props.x);
                const y = Number(props.y);
                const value = (props.payload as { value: string }).value;
                const item = chartData.find((d) => d.name === value);
                return (
                  <text x={x} y={y} dy={4} textAnchor="end" fontSize={13} fill="#0f172a">
                    {item?.flag} {value}
                  </text>
                );
              }}
              width={110}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ fill: '#f1f5f9' }} />
            <Bar dataKey="amount" radius={[0, 4, 4, 0]} barSize={20}>
              {chartData.map((_, index) => (
                <Cell key={index} fill={BAR_COLORS[index % BAR_COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Summary Table */}
      <div className="mt-4 border-t border-border pt-4">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-muted-foreground text-xs">
              <th className="text-left font-medium pb-2">Country</th>
              <th className="text-right font-medium pb-2">Amount</th>
              <th className="text-right font-medium pb-2">% of Total</th>
            </tr>
          </thead>
          <tbody>
            {chartData.map((item) => (
              <tr key={item.code} className="border-t border-border/50">
                <td className="py-2 text-foreground">
                  {item.flag} {item.name}
                </td>
                <td className="py-2 text-right font-medium text-foreground tabular-nums">
                  {formatUSD(item.amount)}
                </td>
                <td className="py-2 text-right text-muted-foreground tabular-nums">
                  {formatPercent(item.pct)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t border-border font-medium">
              <td className="pt-2 text-foreground">Total</td>
              <td className="pt-2 text-right text-foreground tabular-nums">{formatUSD(total)}</td>
              <td className="pt-2 text-right text-muted-foreground">100.0%</td>
            </tr>
          </tfoot>
        </table>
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
}: {
  active?: boolean;
  payload?: Array<{ payload: CountryDataItem }>;
}) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;

  return (
    <div className="bg-foreground text-white px-3 py-2 rounded-lg shadow-lg text-sm">
      <p className="font-medium">
        {item.flag} {item.name}
      </p>
      <p className="text-white/80">
        {formatUSD(item.amount)} ({formatPercent(item.pct)})
      </p>
    </div>
  );
}
