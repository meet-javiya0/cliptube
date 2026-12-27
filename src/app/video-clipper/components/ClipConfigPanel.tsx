'use client';

import React, { useState } from 'react';
import { AlertTriangle, Film, ImagePlay, Music2, Scissors } from 'lucide-react';
import {
  MAX_CLIP_SECONDS,
  estimateBytes,
  validateRange,
  type ClipFormat,
  type ClipRequest,
  type VideoInfo,
} from '@/lib/clip';
import { formatBytes, formatClock } from '@/lib/format';
import RangeSlider from './RangeSlider';
import TimeInput from './TimeInput';
import type { Range } from './VideoClipperClient';

const FORMATS = [
  { id: 'mp4', icon: Film, hint: 'Video' },
  { id: 'mp3', icon: Music2, hint: 'Audio only' },
  { id: 'gif', icon: ImagePlay, hint: `Up to ${MAX_CLIP_SECONDS.gif}s` },
] as const;

const DEFAULT_RESOLUTION = 720;
const label = 'block text-xs font-medium text-muted-foreground uppercase tracking-widest mb-2';
const select =
  'w-full bg-muted/50 border border-border rounded-lg px-3 py-2.5 text-sm text-foreground font-medium focus:outline-hidden focus:border-primary/50 [&>option]:bg-card';

type Props = {
  video: VideoInfo;
  range: Range;
  onRangeChange: (range: Range) => void;
  onCreate: (request: ClipRequest) => void;
};

function Stat({ name, value }: { name: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{name}</p>
      <p className="text-foreground font-semibold text-sm tabular-nums">{value}</p>
    </div>
  );
}

export default function ClipConfigPanel({ video, range, onRangeChange, onCreate }: Props) {
  const [format, setFormat] = useState<ClipFormat>('mp4');
  const [resolution, setResolution] = useState(
    () =>
      (video.qualities.find((q) => q.resolution <= DEFAULT_RESOLUTION) ?? video.qualities[0])
        ?.resolution
  );
  const [precise, setPrecise] = useState(true);
  const [subtitleLang, setSubtitleLang] = useState('');

  const { start, end } = range;
  const max = video.durationSeconds;
  const error = validateRange(start, end, format, max);
  const quality = video.qualities.find((q) => q.resolution === resolution);
  const subtitle = video.subtitles.find((s) => s.lang === subtitleLang);
  const bytes = estimateBytes(end - start, format, quality?.kbps);

  const handleCreate = () => {
    const request: ClipRequest = {
      videoId: video.id,
      title: video.title,
      start,
      end,
      format,
      precise,
    };
    if (format === 'mp4') {
      request.resolution = resolution;
      if (subtitle) request.subtitle = { lang: subtitle.lang, auto: subtitle.auto };
    }
    onCreate(request);
  };

  return (
    <div className="rounded-xl border border-border bg-card p-5 space-y-5">
      <h2 className="flex items-center gap-2 text-foreground font-semibold text-[15px]">
        <Scissors size={16} className="text-primary" /> Clip settings
      </h2>

      <div role="group" aria-label="Output format" className="grid grid-cols-3 gap-2">
        {FORMATS.map(({ id, icon: Icon, hint }) => (
          <button
            key={id}
            type="button"
            aria-pressed={format === id}
            onClick={() => setFormat(id)}
            className={`flex items-center gap-2.5 px-3 sm:px-4 py-3 rounded-lg border-2 text-left transition-colors ${
              format === id
                ? 'border-primary bg-primary/10 text-foreground'
                : 'border-border text-muted-foreground hover:text-foreground'
            }`}
          >
            <Icon size={15} className={`shrink-0 ${format === id ? 'text-primary' : ''}`} />
            <span>
              <span className="block text-sm font-semibold">{id.toUpperCase()}</span>
              <span className="block text-[11px] opacity-80">{hint}</span>
            </span>
          </button>
        ))}
      </div>

      {format === 'mp4' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {video.qualities.length > 0 && (
            <div>
              <label htmlFor="quality" className={label}>
                Quality
              </label>
              <select
                id="quality"
                value={resolution}
                onChange={(e) => setResolution(Number(e.target.value))}
                className={select}
              >
                {video.qualities.map((q) => (
                  <option key={q.resolution} value={q.resolution}>
                    {q.resolution}p
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label htmlFor="cut" className={label}>
              Cut
            </label>
            <select
              id="cut"
              value={precise || subtitle ? 'precise' : 'fast'}
              disabled={!!subtitle}
              onChange={(e) => setPrecise(e.target.value === 'precise')}
              className={select}
            >
              <option value="precise">Precise (slower)</option>
              <option value="fast">Fast (may start a few seconds early)</option>
            </select>
          </div>
          {video.subtitles.length > 0 && (
            <div className="sm:col-span-2">
              <label htmlFor="subtitles" className={label}>
                Subtitles
              </label>
              <select
                id="subtitles"
                value={subtitleLang}
                onChange={(e) => setSubtitleLang(e.target.value)}
                className={select}
              >
                <option value="">None</option>
                {video.subtitles.map((s) => (
                  <option key={s.lang} value={s.lang}>
                    {s.name}
                  </option>
                ))}
              </select>
              {subtitle && (
                <p className="text-xs text-muted-foreground mt-1.5">
                  Added as a track you can turn on or off. Needs a precise cut.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      <div>
        <div className="grid grid-cols-2 gap-3 mb-3">
          <TimeInput
            label="Start time"
            totalSeconds={start}
            maxSeconds={max}
            onChange={(value) => onRangeChange({ start: value, end })}
          />
          <TimeInput
            label="End time"
            totalSeconds={end}
            maxSeconds={max}
            onChange={(value) => onRangeChange({ start, end: value })}
          />
        </div>
        <RangeSlider range={range} max={max} onChange={onRangeChange} />
        <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
          <span>0:00</span>
          <span>{formatClock(max)}</span>
        </div>
        {error && (
          <p
            role="alert"
            className="flex items-center gap-2 mt-2 p-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs"
          >
            <AlertTriangle size={13} className="shrink-0" /> {error}
          </p>
        )}
      </div>

      <div className="rounded-lg bg-muted/50 border border-border px-4 py-3 flex justify-between">
        <Stat name="Clip length" value={end > start ? formatClock(end - start) : '—'} />
        <Stat name="Approx. size" value={bytes ? `~${formatBytes(bytes)}` : '—'} />
        <Stat
          name="Output"
          value={format === 'mp4' && resolution ? `MP4 ${resolution}p` : format.toUpperCase()}
        />
      </div>

      <button
        type="button"
        onClick={handleCreate}
        disabled={!!error}
        className="w-full flex items-center justify-center gap-2.5 py-3.5 rounded-xl bg-primary text-white font-semibold text-sm hover:bg-red-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Scissors size={16} /> Create {format.toUpperCase()} clip
      </button>
    </div>
  );
}
