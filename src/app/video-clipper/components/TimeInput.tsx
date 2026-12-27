'use client';

import React from 'react';

type Props = {
  label: string;
  totalSeconds: number;
  maxSeconds: number;
  onChange: (totalSeconds: number) => void;
};

export default function TimeInput({ label, totalSeconds, maxSeconds, onChange }: Props) {
  const parts = {
    hours: Math.floor(totalSeconds / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
  const units = (['hours', 'minutes', 'seconds'] as const).filter(
    (unit) => unit !== 'hours' || maxSeconds >= 3600
  );

  const handleChange = (unit: keyof typeof parts, text: string) => {
    const limit = unit === 'hours' ? 99 : 59;
    const value = Math.max(0, Math.min(limit, Math.floor(Number(text)) || 0));
    const next = { ...parts, [unit]: value };
    onChange(Math.min(next.hours * 3600 + next.minutes * 60 + next.seconds, maxSeconds));
  };

  return (
    <fieldset>
      <legend className="block text-xs text-muted-foreground mb-1.5 font-medium">{label}</legend>
      <div className="flex items-center gap-1 bg-muted/50 border border-border rounded-lg px-2.5 py-2 focus-within:border-primary/50 transition-colors">
        {units.map((unit, i) => (
          <React.Fragment key={unit}>
            {i > 0 && <span className="text-muted-foreground text-sm font-medium">:</span>}
            <input
              type="number"
              min={0}
              max={unit === 'hours' ? 99 : 59}
              value={String(parts[unit]).padStart(2, '0')}
              onChange={(e) => handleChange(unit, e.target.value)}
              onFocus={(e) => e.target.select()}
              className="w-8 bg-transparent text-center text-foreground text-sm font-medium tabular-nums outline-hidden"
              aria-label={`${label} ${unit}`}
            />
          </React.Fragment>
        ))}
      </div>
      <p className="text-[10px] text-muted-foreground mt-1">
        {units.length === 3 ? 'HH:MM:SS' : 'MM:SS'}
      </p>
    </fieldset>
  );
}
