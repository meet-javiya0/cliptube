'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { Scissors, Music2, Film, AlertTriangle, Play, Loader2, Monitor } from 'lucide-react';
import { VideoMeta, VideoFormat, ClipJob, ProcessState } from './VideoClipperClient';
import TimeInput from './TimeInput';

function clamp(val: number, min: number, max: number) {
  return Math.max(min, Math.min(max, val));
}

function formatDuration(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function estimateSize(
  durationSecs: number,
  format: 'mp4' | 'mp3',
  videoBitrate?: number,
  audioBitrate?: number
): string {
  if (durationSecs <= 0) return '—';

  if (format === 'mp3') {
    // ~128 kbps for MP3 (VBR quality 2 is roughly this)
    const bitsPerSec = audioBitrate || 128_000;
    const mb = (durationSecs * bitsPerSec) / 8 / 1_048_576;
    return `~${mb.toFixed(1)} MB`;
  }

  // For MP4: video bitrate + audio bitrate
  const vBps = videoBitrate || 2_500_000; // fallback 2.5 Mbps
  const aBps = audioBitrate || 128_000;   // fallback 128 kbps
  const totalBps = vBps + aBps;
  const mb = (durationSecs * totalBps) / 8 / 1_048_576;
  return `~${mb.toFixed(1)} MB`;
}

type Props = {
  meta: VideoMeta;
  onClipChange: (job: ClipJob) => void;
  onProcess: (job: ClipJob) => void;
  processState: ProcessState;
  availableFormats: VideoFormat[];
  bestAudioItag: number | null;
  bestAudioBitrate: number;
};

export default function ClipConfigPanel({
  meta,
  onClipChange,
  onProcess,
  processState,
  availableFormats,
  bestAudioItag,
  bestAudioBitrate,
}: Props) {
  const [format, setFormat] = useState<'mp4' | 'mp3'>('mp4');
  const [startSecs, setStartSecs] = useState(0);
  const [endSecs, setEndSecs] = useState(Math.min(60, meta.durationSeconds));
  const [rangeError, setRangeError] = useState('');
  const [selectedQuality, setSelectedQuality] = useState<string>('');

  const MAX = meta.durationSeconds || 1;
  const clipDuration = Math.max(0, endSecs - startSecs);

  // Slider drag state
  const trackRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef<'start' | 'end' | null>(null);
  const startSecsRef = useRef(startSecs);
  const endSecsRef = useRef(endSecs);

  useEffect(() => { startSecsRef.current = startSecs; }, [startSecs]);
  useEffect(() => { endSecsRef.current = endSecs; }, [endSecs]);

  useEffect(() => {
    setStartSecs(0);
    setEndSecs(Math.min(60, meta.durationSeconds));
    setRangeError('');
    setSelectedQuality('');
  }, [meta.id, meta.durationSeconds]);

  // Auto-select best quality when formats arrive
  useEffect(() => {
    if (availableFormats.length > 0 && !selectedQuality) {
      // Default to 720p if available, otherwise the first
      const preferred =
        availableFormats.find((f) => f.qualityLabel === '720p') ||
        availableFormats.find((f) => f.qualityLabel === '1080p') ||
        availableFormats[0];
      if (preferred) {
        setSelectedQuality(String(preferred.itag));
      }
    }
  }, [availableFormats, selectedQuality]);

  const selectedFormat = availableFormats.find(
    (f) => String(f.itag) === selectedQuality
  );

  const validate = useCallback(
    (start: number, end: number): string => {
      if (start < 0) return 'Start time cannot be negative.';
      if (end > MAX) return `End time exceeds video duration (${formatDuration(MAX)}).`;
      if (start >= end) return 'Start time must be before end time.';
      if (end - start < 1) return 'Clip must be at least 1 second long.';
      if (end - start > 3600) return 'Clips longer than 60 minutes are not supported.';
      return '';
    },
    [MAX]
  );

  const getSecsFromPointer = useCallback((clientX: number): number => {
    if (!trackRef.current) return 0;
    const rect = trackRef.current.getBoundingClientRect();
    const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
    return Math.round(ratio * MAX);
  }, [MAX]);

  const getCurrentJob = useCallback(
    (start: number, end: number, fmt: 'mp4' | 'mp3'): ClipJob => {
      const job: ClipJob = { startSeconds: start, endSeconds: end, format: fmt };
      if (fmt === 'mp4' && selectedFormat) {
        job.videoItag = selectedFormat.itag;
        if (!selectedFormat.hasAudio && bestAudioItag) {
          job.audioItag = bestAudioItag;
        }
      }
      return job;
    },
    [selectedFormat, bestAudioItag]
  );

  const handleTrackPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (isProcessing) return;
    e.currentTarget.setPointerCapture(e.pointerId);

    const clickedSecs = getSecsFromPointer(e.clientX);
    const startDist = Math.abs(clickedSecs - startSecsRef.current);
    const endDist = Math.abs(clickedSecs - endSecsRef.current);

    if (startDist < endDist) {
      draggingRef.current = 'start';
    } else if (endDist < startDist) {
      draggingRef.current = 'end';
    } else {
      draggingRef.current = clickedSecs <= startSecsRef.current ? 'start' : 'end';
    }

    if (draggingRef.current === 'start') {
      const adjusted = Math.min(clickedSecs, endSecsRef.current - 1);
      setStartSecs(adjusted);
      const err = validate(adjusted, endSecsRef.current);
      setRangeError(err);
      if (!err) onClipChange(getCurrentJob(adjusted, endSecsRef.current, format));
    } else {
      const adjusted = Math.max(clickedSecs, startSecsRef.current + 1);
      setEndSecs(adjusted);
      const err = validate(startSecsRef.current, adjusted);
      setRangeError(err);
      if (!err) onClipChange(getCurrentJob(startSecsRef.current, adjusted, format));
    }
  }, [getSecsFromPointer, validate, onClipChange, format, getCurrentJob]);

  const handleTrackPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || isProcessing) return;
    const secs = getSecsFromPointer(e.clientX);

    if (draggingRef.current === 'start') {
      const adjusted = Math.min(secs, endSecsRef.current - 1);
      setStartSecs(adjusted);
      const err = validate(adjusted, endSecsRef.current);
      setRangeError(err);
      if (!err) onClipChange(getCurrentJob(adjusted, endSecsRef.current, format));
    } else {
      const adjusted = Math.max(secs, startSecsRef.current + 1);
      setEndSecs(adjusted);
      const err = validate(startSecsRef.current, adjusted);
      setRangeError(err);
      if (!err) onClipChange(getCurrentJob(startSecsRef.current, adjusted, format));
    }
  }, [getSecsFromPointer, validate, onClipChange, format, getCurrentJob]);

  const handleTrackPointerUp = useCallback(() => {
    draggingRef.current = null;
  }, []);

  const handleStartChange = (secs: number) => {
    const clamped = clamp(secs, 0, MAX);
    setStartSecs(clamped);
    const err = validate(clamped, endSecs);
    setRangeError(err);
    if (!err) onClipChange(getCurrentJob(clamped, endSecs, format));
  };

  const handleEndChange = (secs: number) => {
    const clamped = clamp(secs, 0, MAX);
    setEndSecs(clamped);
    const err = validate(startSecs, clamped);
    setRangeError(err);
    if (!err) onClipChange(getCurrentJob(startSecs, clamped, format));
  };

  const handleFormatChange = (f: 'mp4' | 'mp3') => {
    setFormat(f);
    onClipChange(getCurrentJob(startSecs, endSecs, f));
  };

  const handleQualityChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedQuality(e.target.value);
  };

  const handleProcess = () => {
    const err = validate(startSecs, endSecs);
    if (err) {
      setRangeError(err);
      toast.error('Invalid clip range', { description: err });
      return;
    }
    const qualityLabel = selectedFormat?.qualityLabel || '';
    toast.info(`Processing ${format.toUpperCase()} clip…`, {
      description: `${formatDuration(startSecs)} → ${formatDuration(endSecs)}${qualityLabel ? ` • ${qualityLabel}` : ''}`,
    });
    onProcess(getCurrentJob(startSecs, endSecs, format));
  };

  const isProcessing = processState.status === 'processing' || processState.status === 'validating';
  const startPct = (startSecs / MAX) * 100;
  const endPct = (endSecs / MAX) * 100;

  return (
    <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-5 space-y-5">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Scissors size={16} className="text-[hsl(var(--primary))]" />
        <h3 className="text-[hsl(var(--foreground))] font-semibold text-[15px]">Clip Settings</h3>
      </div>

      {/* Format Toggle */}
      <div>
        <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-widest mb-2">
          Output Format
        </label>
        <div className="grid grid-cols-2 gap-2">
          {(['mp4', 'mp3'] as const).map((f) => (
            <button
              key={`format-${f}`}
              type="button"
              onClick={() => handleFormatChange(f)}
              disabled={isProcessing}
              className={`flex items-center gap-2.5 px-4 py-3 rounded-lg border-2 text-sm font-medium transition-all duration-150 ${
                format === f
                  ? 'border-[hsl(var(--primary))] bg-[hsl(var(--primary)/0.12)] text-[hsl(var(--foreground))]'
                  : 'border-[hsl(var(--border))] bg-transparent text-[hsl(var(--muted-foreground))] hover:border-[hsl(var(--muted-foreground)/0.4)] hover:text-[hsl(var(--foreground))]'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {f === 'mp4' ? (
                <Film size={15} className={format === f ? 'text-[hsl(var(--primary))]' : ''} />
              ) : (
                <Music2 size={15} className={format === f ? 'text-[hsl(var(--primary))]' : ''} />
              )}
              <div className="text-left">
                <div className="font-semibold">{f.toUpperCase()}</div>
                <div className="text-[11px] opacity-70">
                  {f === 'mp4' ? 'Video clip' : 'Audio only'}
                </div>
              </div>
              {format === f && (
                <div className="ml-auto w-2 h-2 rounded-full bg-[hsl(var(--primary))]" />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Quality Selector — only for MP4 */}
      {format === 'mp4' && availableFormats.length > 0 && (
        <div>
          <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-widest mb-2">
            Video Quality
          </label>
          <div className="relative">
            <Monitor
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[hsl(var(--muted-foreground))] pointer-events-none"
            />
            <select
              value={selectedQuality}
              onChange={handleQualityChange}
              disabled={isProcessing}
              className="w-full appearance-none bg-[hsl(var(--muted)/0.5)] border border-[hsl(var(--border))] rounded-lg pl-9 pr-10 py-2.5 text-sm text-[hsl(var(--foreground))] font-medium focus:outline-none focus:border-[hsl(var(--primary)/0.5)] transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {availableFormats.map((f) => (
                <option
                  key={`quality-${f.itag}`}
                  value={String(f.itag)}
                  className="bg-[hsl(var(--card))] text-[hsl(var(--foreground))]"
                >
                  {f.qualityLabel} ({f.width}×{f.height})
                  {f.hasAudio ? ' • muxed' : ''}
                </option>
              ))}
            </select>
            {/* Dropdown arrow */}
            <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path
                  d="M3 4.5L6 7.5L9 4.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-[hsl(var(--muted-foreground))]"
                />
              </svg>
            </div>
          </div>
          {selectedFormat && !selectedFormat.hasAudio && (
            <p className="text-[10px] text-[hsl(var(--muted-foreground))] mt-1.5">
              Video-only stream — audio will be merged automatically.
            </p>
          )}
        </div>
      )}

      {/* Time Range */}
      <div>
        <label className="block text-xs font-medium text-[hsl(var(--muted-foreground))] uppercase tracking-widest mb-3">
          Time Range
        </label>

        {/* Dual time inputs */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          <TimeInput
            label="Start Time"
            totalSeconds={startSecs}
            maxSeconds={MAX}
            onChange={handleStartChange}
            disabled={isProcessing}
          />
          <TimeInput
            label="End Time"
            totalSeconds={endSecs}
            maxSeconds={MAX}
            onChange={handleEndChange}
            disabled={isProcessing}
          />
        </div>

        {/* Visual range bar */}
        <div className="relative mb-2 py-3">
          <div
            ref={trackRef}
            className={`h-2 w-full rounded-full bg-[hsl(var(--muted))] relative ${isProcessing ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
            onPointerDown={handleTrackPointerDown}
            onPointerMove={handleTrackPointerMove}
            onPointerUp={handleTrackPointerUp}
            onPointerLeave={handleTrackPointerUp}
          >
            <div
              className="absolute h-full bg-[hsl(var(--primary)/0.7)] rounded-full"
              style={{ left: `${startPct}%`, width: `${endPct - startPct}%` }}
            />
          </div>

          {/* Start thumb */}
          <div
            className="absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-[hsl(var(--primary))] border-2 border-[hsl(var(--card))] shadow pointer-events-none"
            style={{ left: `calc(${startPct}% - 8px)` }}
          />
          {/* End thumb */}
          <div
            className="absolute top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-[hsl(var(--primary))] border-2 border-[hsl(var(--card))] shadow pointer-events-none"
            style={{ left: `calc(${endPct}% - 8px)` }}
          />
        </div>

        {/* Range labels */}
        <div className="flex justify-between text-[11px] text-[hsl(var(--muted-foreground))] tabular-nums">
          <span>0:00</span>
          <span>{formatDuration(MAX)}</span>
        </div>

        {/* Error */}
        {rangeError && (
          <div className="flex items-start gap-2 mt-2 p-2.5 rounded-lg bg-red-500/10 border border-red-500/20 animate-fade-in">
            <AlertTriangle size={13} className="text-red-400 shrink-0 mt-0.5" />
            <p className="text-red-400 text-xs leading-snug">{rangeError}</p>
          </div>
        )}
      </div>

      {/* Clip Summary */}
      <div className="rounded-lg bg-[hsl(var(--muted)/0.5)] border border-[hsl(var(--border))] px-4 py-3 flex items-center justify-between">
        <div className="space-y-0.5">
          <p className="text-xs text-[hsl(var(--muted-foreground))]">Clip duration</p>
          <p className="text-[hsl(var(--foreground))] font-semibold text-sm tabular-nums">
            {clipDuration > 0 ? formatDuration(clipDuration) : '—'}
          </p>
        </div>
        <div className="h-8 w-px bg-[hsl(var(--border))]" />
        <div className="space-y-0.5 text-right">
          <p className="text-xs text-[hsl(var(--muted-foreground))]">Est. file size</p>
          <p className="text-[hsl(var(--foreground))] font-semibold text-sm tabular-nums">
            {clipDuration > 0
              ? estimateSize(
                  clipDuration,
                  format,
                  selectedFormat?.bitrate,
                  bestAudioBitrate || undefined
                )
              : '—'}
          </p>
        </div>
        <div className="h-8 w-px bg-[hsl(var(--border))]" />
        <div className="space-y-0.5 text-right">
          <p className="text-xs text-[hsl(var(--muted-foreground))]">Quality</p>
          <p className="text-[hsl(var(--foreground))] font-semibold text-sm uppercase">
            {format === 'mp4' && selectedFormat
              ? `${format} ${selectedFormat.qualityLabel}`
              : format}
          </p>
        </div>
      </div>

      {/* Process Button */}
      <button
        type="button"
        onClick={handleProcess}
        disabled={isProcessing || !!rangeError || clipDuration < 1}
        className="w-full flex items-center justify-center gap-2.5 py-3.5 rounded-xl bg-[hsl(var(--primary))] text-white font-semibold text-sm hover:bg-red-500 active:scale-[0.98] transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-red-500/20"
      >
        {isProcessing ? (
          <>
            <Loader2 size={16} className="animate-spin" />
            Processing…
          </>
        ) : (
          <>
            <Play size={16} />
            {format === 'mp4' ? 'Clip & Download MP4' : 'Convert & Download MP3'}
            {format === 'mp4' && selectedFormat && (
              <span className="text-xs opacity-75 ml-1">({selectedFormat.qualityLabel})</span>
            )}
          </>
        )}
      </button>
    </div>
  );
}