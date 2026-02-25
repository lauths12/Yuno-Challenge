import { AlertTriangle, Zap, Clock, TrendingUp } from 'lucide-react';
import type { AnomalyAlert } from '@/types';
import { cn } from '@/lib/utils';
import { formatDistanceToNow, parseISO } from 'date-fns';
import { COUNTRY_CONFIGS } from '@/data/constants';

interface AnomalyAlertsProps {
  alerts: AnomalyAlert[];
}

const ALERT_TYPE_ICONS: Record<AnomalyAlert['type'], React.ReactNode> = {
  chargeback_spike: <Zap className="w-4 h-4" />,
  settlement_delay: <Clock className="w-4 h-4" />,
  fx_anomaly: <TrendingUp className="w-4 h-4" />,
  high_discrepancy: <AlertTriangle className="w-4 h-4" />,
};

export function AnomalyAlerts({ alerts }: AnomalyAlertsProps) {
  const sortedAlerts = [...alerts].sort((a, b) => {
    // Critical first, then by time
    if (a.severity !== b.severity) return a.severity === 'critical' ? -1 : 1;
    return new Date(b.detectedAt).getTime() - new Date(a.detectedAt).getTime();
  });

  return (
    <div className="bg-white rounded-xl border border-border shadow-sm p-6 h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-foreground">Anomaly Alerts</h3>
        <span className="text-xs font-medium text-muted-foreground bg-muted px-2 py-1 rounded-full">
          {alerts.length} active
        </span>
      </div>

      <div className="flex-1 overflow-auto space-y-3 -mx-1 px-1">
        {sortedAlerts.map((alert) => (
          <AlertCard key={alert.id} alert={alert} />
        ))}
      </div>
    </div>
  );
}

// ============================================================
// Alert Card
// ============================================================

function AlertCard({ alert }: { alert: AnomalyAlert }) {
  const isCritical = alert.severity === 'critical';

  let timeAgo: string;
  try {
    timeAgo = formatDistanceToNow(parseISO(alert.detectedAt), { addSuffix: true });
  } catch {
    timeAgo = 'recently';
  }

  return (
    <div
      className={cn(
        'rounded-lg border p-4 transition-colors',
        isCritical
          ? 'border-danger/30 bg-danger/5'
          : 'border-warning/30 bg-warning/5'
      )}
    >
      <div className="flex items-start gap-3">
        {/* Severity indicator */}
        <div className="mt-0.5 relative">
          <div
            className={cn(
              'w-8 h-8 rounded-lg flex items-center justify-center',
              isCritical ? 'bg-danger/10 text-danger' : 'bg-warning/10 text-warning'
            )}
          >
            {ALERT_TYPE_ICONS[alert.type]}
          </div>
          {isCritical && (
            <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-danger opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-danger" />
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span
              className={cn(
                'inline-flex items-center text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded',
                isCritical
                  ? 'bg-danger/10 text-danger'
                  : 'bg-warning/10 text-warning'
              )}
            >
              {alert.severity}
            </span>
            {alert.country && (
              <span className="text-xs text-muted-foreground">
                {COUNTRY_CONFIGS[alert.country].flag} {COUNTRY_CONFIGS[alert.country].name}
              </span>
            )}
          </div>

          <p className="text-sm font-medium text-foreground leading-tight">{alert.title}</p>
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed line-clamp-2">
            {alert.description}
          </p>

          <div className="flex items-center gap-3 mt-2">
            <span className="text-[11px] text-muted-foreground">{timeAgo}</span>
            <span className="text-[11px] text-muted-foreground">
              Metric: {alert.metric} / threshold: {alert.threshold}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
