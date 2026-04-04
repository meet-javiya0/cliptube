'use client';

import React, { useState, useEffect } from 'react';

function secsToHMS(totalSecs: number) {
  const h = Math.floor(totalSecs / 3600);
  const m = Math.floor((totalSecs % 3600) / 60);
  const s = totalSecs % 60;
  return { h, m, s };
}

type Props = {
  label: string;
  totalSeconds: number;
  maxSeconds: number;
  onChange: (totalSeconds: number) => void;
  disabled?: boolean;
};

export default function TimeInput({ label, totalSeconds, maxSeconds, onChange, disabled }: Props) {
  const { h, m, s } = secsToHMS(totalSeconds);
  const [hours, setHours] = useState(h);
  const [minutes, setMinutes] = useState(m);
  const [seconds, setSeconds] = useState(s);

  useEffect(() => {
    const { h: nh, m: nm, s: ns } = secsToHMS(totalSeconds);
    setHours(nh);
    setMinutes(nm);
    setSeconds(ns);
  }, [totalSeconds]);

  const commit = (nh: number, nm: number, ns: number) => {
    const total = nh * 3600 + nm * 60 + ns;
    onChange(Math.min(total, maxSeconds));
  };

  const handleH = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Math.max(0, Math.min(99, Number(e.target.value) || 0));
    setHours(v);
    commit(v, minutes, seconds);
  };
  const handleM = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Math.max(0, Math.min(59, Number(e.target.value) || 0));
    setMinutes(v);
    commit(hours, v, seconds);
  };
  const handleS = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Math.max(0, Math.min(59, Number(e.target.value) || 0));
    setSeconds(v);
    commit(hours, minutes, v);
  };

  const showHours = maxSeconds >= 3600;

  return (
    <div>
      <label className="block text-xs text-[hsl(var(--muted-foreground))] mb-1.5 font-medium">
        {label}
      </label>
      <div className="flex items-center gap-1 bg-[hsl(var(--muted)/0.5)] border border-[hsl(var(--border))] rounded-lg px-2.5 py-2 focus-within:border-[hsl(var(--primary)/0.5)] transition-colors duration-150">
        {showHours && (
          <>
            <input
              type="number"
              min={0}
              max={99}
              value={String(hours).padStart(2, '0')}
              onChange={handleH}
              disabled={disabled}
              className="w-8 bg-transparent text-center text-[hsl(var(--foreground))] text-sm font-medium tabular-nums outline-none disabled:opacity-50"
              aria-label={`${label} hours`}
            />
            <span className="text-[hsl(var(--muted-foreground))] text-sm font-medium">:</span>
          </>
        )}
        <input
          type="number"
          min={0}
          max={59}
          value={String(minutes).padStart(2, '0')}
          onChange={handleM}
          disabled={disabled}
          className="w-8 bg-transparent text-center text-[hsl(var(--foreground))] text-sm font-medium tabular-nums outline-none disabled:opacity-50"
          aria-label={`${label} minutes`}
        />
        <span className="text-[hsl(var(--muted-foreground))] text-sm font-medium">:</span>
        <input
          type="number"
          min={0}
          max={59}
          value={String(seconds).padStart(2, '0')}
          onChange={handleS}
          disabled={disabled}
          className="w-8 bg-transparent text-center text-[hsl(var(--foreground))] text-sm font-medium tabular-nums outline-none disabled:opacity-50"
          aria-label={`${label} seconds`}
        />
      </div>
      <p className="text-[10px] text-[hsl(var(--muted-foreground))] mt-1 tabular-nums">
        {showHours ? 'HH' : ''}{showHours ? ':' : ''}MM:SS
      </p>
    </div>
  );
}