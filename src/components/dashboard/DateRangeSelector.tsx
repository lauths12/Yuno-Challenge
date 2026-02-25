import { useState } from 'react';
import { Calendar } from 'lucide-react';
import { subDays, format } from 'date-fns';
import { cn } from '@/lib/utils';

interface DateRangeSelectorProps {
  value: { from: Date; to: Date };
  onChange: (range: { from: Date; to: Date }) => void;
}

type PresetKey = '7d' | '30d' | '60d' | 'custom';

const PRESETS: { key: PresetKey; label: string; days: number }[] = [
  { key: '7d', label: '7 Days', days: 7 },
  { key: '30d', label: '30 Days', days: 30 },
  { key: '60d', label: '60 Days', days: 60 },
];

export function DateRangeSelector({ value, onChange }: DateRangeSelectorProps) {
  const [activePreset, setActivePreset] = useState<PresetKey>('60d');
  const [showCustom, setShowCustom] = useState(false);

  const handlePreset = (preset: (typeof PRESETS)[number]) => {
    setActivePreset(preset.key);
    setShowCustom(false);
    onChange({ from: subDays(new Date(), preset.days), to: new Date() });
  };

  const handleCustomToggle = () => {
    setActivePreset('custom');
    setShowCustom(true);
  };

  const handleCustomChange = (field: 'from' | 'to', dateStr: string) => {
    if (!dateStr) return;
    const date = new Date(dateStr + 'T00:00:00');
    if (isNaN(date.getTime())) return;
    onChange({ ...value, [field]: date });
  };

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {PRESETS.map((preset) => (
        <button
          key={preset.key}
          onClick={() => handlePreset(preset)}
          className={cn(
            'px-3 py-1.5 text-sm font-medium rounded-lg transition-colors',
            activePreset === preset.key
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground hover:bg-secondary hover:text-secondary-foreground'
          )}
        >
          {preset.label}
        </button>
      ))}

      <button
        onClick={handleCustomToggle}
        className={cn(
          'px-3 py-1.5 text-sm font-medium rounded-lg transition-colors inline-flex items-center gap-1.5',
          activePreset === 'custom'
            ? 'bg-primary text-primary-foreground'
            : 'bg-muted text-muted-foreground hover:bg-secondary hover:text-secondary-foreground'
        )}
      >
        <Calendar className="w-3.5 h-3.5" />
        Custom
      </button>

      {showCustom && (
        <div className="flex items-center gap-2 ml-2">
          <input
            type="date"
            value={format(value.from, 'yyyy-MM-dd')}
            onChange={(e) => handleCustomChange('from', e.target.value)}
            className="px-2 py-1.5 text-sm rounded-lg border border-input bg-white text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <span className="text-sm text-muted-foreground">to</span>
          <input
            type="date"
            value={format(value.to, 'yyyy-MM-dd')}
            onChange={(e) => handleCustomChange('to', e.target.value)}
            className="px-2 py-1.5 text-sm rounded-lg border border-input bg-white text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>
      )}
    </div>
  );
}
