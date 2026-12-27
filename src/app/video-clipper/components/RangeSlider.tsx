'use client';

import React, { useRef } from 'react';
import type { Range } from './VideoClipperClient';

type Props = { range: Range; max: number; onChange: (range: Range) => void };

const thumb =
  'absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-primary border-2 border-card shadow pointer-events-none';

/** Pointer control only; the time inputs offer the same choice to keyboard users. */
export default function RangeSlider({ range, max, onChange }: Props) {
  const dragging = useRef<'start' | 'end' | null>(null);

  const secondsAt = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    return Math.round(ratio * max);
  };

  const move = (seconds: number) => {
    if (dragging.current === 'start') {
      onChange({ ...range, start: Math.max(0, Math.min(seconds, range.end - 1)) });
    } else if (dragging.current === 'end') {
      onChange({ ...range, end: Math.min(max, Math.max(seconds, range.start + 1)) });
    }
  };

  const handleDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const seconds = secondsAt(e);
    const toStart = Math.abs(seconds - range.start);
    const toEnd = Math.abs(seconds - range.end);
    dragging.current = toStart < toEnd || seconds < range.start ? 'start' : 'end';
    move(seconds);
  };

  const stop = () => {
    dragging.current = null;
  };
  const left = `${(range.start / max) * 100}%`;
  const right = `${(range.end / max) * 100}%`;

  return (
    <div
      aria-hidden
      className="relative h-8 cursor-pointer touch-none"
      onPointerDown={handleDown}
      onPointerMove={(e) => dragging.current && move(secondsAt(e))}
      onPointerUp={stop}
      onPointerCancel={stop}
    >
      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-2 rounded-full bg-muted pointer-events-none">
        <div
          className="absolute h-full bg-primary/70 rounded-full"
          style={{ left, right: `calc(100% - ${right})` }}
        />
      </div>
      <div className={thumb} style={{ left }} />
      <div className={thumb} style={{ left: right }} />
    </div>
  );
}
