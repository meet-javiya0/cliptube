'use client';

import React, { useId, useState } from 'react';
import { AlertTriangle, Film, ImagePlay, ListVideo, Music2, Scissors } from 'lucide-react';
import {
  CROP_POSITIONS,
  CROP_SHAPES,
  GIF_SPEEDS,
  GIF_WIDTHS,
  MAX_CLIP_SECONDS,
  MP3_BITRATES,
  estimateBytes,
  validateRange,
  type ClipFormat,
  type ClipRequest,
  type Crop,
  type VideoInfo,
} from '@/lib/clip';
import { formatBytes, formatClock } from '@/lib/format';
import type { JobTask } from '../useClipJobs';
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
  onCreate: (tasks: JobTask[]) => void;
};

function Stat({ name, value }: { name: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{name}</p>
      <p className="text-foreground font-semibold text-sm tabular-nums">{value}</p>
    </div>
  );
}

type SelectProps = {
  name: string;
  value: string | number | undefined;
  options: { value: string | number; text: string }[];
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
};

function Select({ name, value, options, onChange, disabled, className }: SelectProps) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className={label}>
        {name}
      </label>
      <select
        id={id}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        className={select}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.text}
          </option>
        ))}
      </select>
    </div>
  );
}

const CROP_NAMES = { '9:16': 'Vertical (9:16)', '1:1': 'Square (1:1)' };
const SPEED_NAMES = { 20: 'Smooth (20 fps)', 12: 'Normal (12 fps)', 8: 'Small file (8 fps)' };

export default function ClipConfigPanel({ video, range, onRangeChange, onCreate }: Props) {
  const [format, setFormat] = useState<ClipFormat>('mp4');
  const [resolution, setResolution] = useState(
    () =>
      (video.qualities.find((q) => q.resolution <= DEFAULT_RESOLUTION) ?? video.qualities[0])
        ?.resolution
  );
  const [precise, setPrecise] = useState(true);
  const [subtitleLang, setSubtitleLang] = useState('');
  const [mp3Kbps, setMp3Kbps] = useState(0);
  const [gifWidth, setGifWidth] = useState(480);
  const [gifFps, setGifFps] = useState(12);
  const [cropShape, setCropShape] = useState('');
  const [cropPosition, setCropPosition] = useState<Crop['position']>('center');

  const { start, end } = range;
  const max = video.durationSeconds;
  const error = validateRange(start, end, format, max);
  const quality = video.qualities.find((q) => q.resolution === resolution);
  const subtitle = video.subtitles.find((s) => s.lang === subtitleLang);
  const shape = CROP_SHAPES.find((s) => s === cropShape);
  const bytes = shape
    ? null
    : estimateBytes(end - start, format, quality?.kbps, mp3Kbps || undefined);
  const chapter = video.chapters.findIndex((c) => c.start === start && c.end === end);
  const chapters = video.chapters.filter((c) => !validateRange(c.start, c.end, format, max));

  const buildTask = (from: number, to: number, title: string): JobTask => {
    const request: ClipRequest = {
      videoId: video.id,
      title,
      start: from,
      end: to,
      format,
      precise,
    };
    if (format === 'mp4') {
      request.resolution = resolution;
      if (subtitle) request.subtitle = { lang: subtitle.lang, auto: subtitle.auto };
    }
    if (format === 'mp3' && mp3Kbps) request.mp3Kbps = mp3Kbps;
    if (format === 'gif') request.gif = { width: gifWidth, fps: gifFps };
    if (format !== 'mp3' && shape) request.crop = { shape, position: cropPosition };
    return { kind: 'clip', request };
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

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {format === 'mp4' && video.qualities.length > 0 && (
          <Select
            name="Quality"
            value={resolution}
            onChange={(value) => setResolution(Number(value))}
            options={video.qualities.map((q) => ({
              value: q.resolution,
              text: `${q.resolution}p`,
            }))}
          />
        )}
        {format === 'mp4' && (
          <Select
            name="Cut"
            value={precise || subtitle ? 'precise' : 'fast'}
            disabled={!!subtitle}
            onChange={(value) => setPrecise(value === 'precise')}
            options={[
              { value: 'precise', text: 'Precise (slower)' },
              { value: 'fast', text: 'Fast (may start a few seconds early)' },
            ]}
          />
        )}
        {format === 'mp3' && (
          <Select
            name="Quality"
            className="sm:col-span-2"
            value={mp3Kbps}
            onChange={(value) => setMp3Kbps(Number(value))}
            options={[
              { value: 0, text: 'Best (variable bitrate)' },
              ...MP3_BITRATES.map((kbps) => ({ value: kbps, text: `${kbps} kbit/s` })),
            ]}
          />
        )}
        {format === 'gif' && (
          <>
            <Select
              name="Width"
              value={gifWidth}
              onChange={(value) => setGifWidth(Number(value))}
              options={GIF_WIDTHS.map((width) => ({ value: width, text: `${width} pixels` }))}
            />
            <Select
              name="Motion"
              value={gifFps}
              onChange={(value) => setGifFps(Number(value))}
              options={GIF_SPEEDS.map((fps) => ({ value: fps, text: SPEED_NAMES[fps] }))}
            />
          </>
        )}
        {format !== 'mp3' && (
          <>
            <Select
              name="Shape"
              className={shape ? '' : 'sm:col-span-2'}
              value={cropShape}
              onChange={setCropShape}
              options={[
                { value: '', text: 'Original' },
                ...CROP_SHAPES.map((s) => ({ value: s, text: CROP_NAMES[s] })),
              ]}
            />
            {shape && (
              <Select
                name="Keep"
                value={cropPosition}
                onChange={(value) => setCropPosition(value as Crop['position'])}
                options={CROP_POSITIONS.map((position) => ({
                  value: position,
                  text: `The ${position} of the picture`,
                }))}
              />
            )}
          </>
        )}
        {format === 'mp4' && video.subtitles.length > 0 && (
          <div className="sm:col-span-2">
            <Select
              name="Subtitles"
              value={subtitleLang}
              onChange={setSubtitleLang}
              options={[
                { value: '', text: 'None' },
                ...video.subtitles.map((s) => ({ value: s.lang, text: s.name })),
              ]}
            />
            {subtitle && (
              <p className="text-xs text-muted-foreground mt-1.5">
                Added as a track you can turn on or off. Needs a precise cut.
              </p>
            )}
          </div>
        )}
      </div>

      {video.chapters.length > 0 && (
        <div className="space-y-2">
          <Select
            name="Chapter"
            value={chapter}
            onChange={(value) => {
              const chosen = video.chapters[Number(value)];
              if (chosen) onRangeChange({ start: chosen.start, end: chosen.end });
            }}
            options={[
              { value: -1, text: 'Custom time range' },
              ...video.chapters.map((c, i) => ({
                value: i,
                text: `${formatClock(c.start)} ${c.title}`,
              })),
            ]}
          />
          {chapters.length > 1 && (
            <button
              type="button"
              onClick={() =>
                onCreate(
                  chapters.map((c) =>
                    buildTask(c.start, c.end, `${video.chapters.indexOf(c) + 1}. ${c.title}`)
                  )
                )
              }
              className="flex items-center gap-2 text-sm text-primary hover:underline"
            >
              <ListVideo size={15} />
              {chapters.length === video.chapters.length
                ? `Create one ${format.toUpperCase()} for each of the ${chapters.length} chapters`
                : `Create one ${format.toUpperCase()} for each of the ${chapters.length} chapters that are short enough`}
            </button>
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
        onClick={() => onCreate([buildTask(start, end, video.title)])}
        disabled={!!error}
        className="w-full flex items-center justify-center gap-2.5 py-3.5 rounded-xl bg-primary text-white font-semibold text-sm hover:bg-red-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <Scissors size={16} /> Create {format.toUpperCase()} clip
      </button>
    </div>
  );
}
