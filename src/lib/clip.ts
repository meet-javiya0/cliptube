import { isVideoId } from './youtube';

export const CLIP_FORMATS = ['mp4', 'mp3', 'gif'] as const;
export type ClipFormat = (typeof CLIP_FORMATS)[number];

export const MAX_CLIP_SECONDS: Record<ClipFormat, number> = { mp4: 3600, mp3: 3600, gif: 30 };

export type Quality = { resolution: number; kbps: number };
export type SubtitleTrack = { lang: string; name: string; auto: boolean };

export type VideoInfo = {
  id: string;
  title: string;
  channel: string;
  durationSeconds: number;
  thumbnail: string;
  viewCount: number | null;
  uploadDate: string | null;
  qualities: Quality[];
  subtitles: SubtitleTrack[];
};

export type ClipRequest = {
  videoId: string;
  title: string;
  start: number;
  end: number;
  format: ClipFormat;
  /** Largest allowed resolution (the short side, as in "720p"). */
  resolution?: number;
  /** Cut exactly at the chosen times (re-encodes) instead of at the nearest keyframe. */
  precise: boolean;
  subtitle?: { lang: string; auto: boolean };
};

export type ClipEvent =
  | { type: 'queued' }
  | { type: 'progress'; stage: string; percent: number | null }
  | { type: 'ready'; id: string; fileName: string; size: number }
  | { type: 'error'; message: string };

export function validateRange(
  start: number,
  end: number,
  format: ClipFormat,
  duration = Infinity
): string {
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 'Start and end must be numbers.';
  if (start < 0) return 'Start time cannot be negative.';
  if (start >= end) return 'Start time must be before end time.';
  if (end - start < 1) return 'Clip must be at least 1 second long.';
  if (end > duration) return 'End time is past the end of the video.';
  const max = MAX_CLIP_SECONDS[format];
  if (end - start > max) {
    const limit = max >= 60 ? `${max / 60} minutes` : `${max} seconds`;
    return `${format.toUpperCase()} clips can be at most ${limit} long.`;
  }
  return '';
}

/** Validates an untrusted request body. */
export function parseClipRequest(body: unknown): { clip: ClipRequest } | { error: string } {
  if (typeof body !== 'object' || body === null) return { error: 'Invalid request body.' };
  const b = body as Record<string, unknown>;

  if (!isVideoId(b.videoId)) return { error: 'Invalid video ID.' };
  if (!CLIP_FORMATS.includes(b.format as ClipFormat)) {
    return { error: `Format must be one of: ${CLIP_FORMATS.join(', ')}.` };
  }
  const format = b.format as ClipFormat;
  if (typeof b.start !== 'number' || typeof b.end !== 'number') {
    return { error: 'Start and end must be numbers.' };
  }
  const rangeError = validateRange(b.start, b.end, format);
  if (rangeError) return { error: rangeError };

  const clip: ClipRequest = {
    videoId: b.videoId,
    title: typeof b.title === 'string' ? b.title.slice(0, 200) : '',
    start: b.start,
    end: b.end,
    format,
    precise: b.precise !== false,
  };

  if (b.resolution !== undefined) {
    const r = b.resolution;
    if (typeof r !== 'number' || !Number.isInteger(r) || r < 1 || r > 8640) {
      return { error: 'Invalid resolution.' };
    }
    clip.resolution = r;
  }

  if (b.subtitle !== undefined) {
    const s = b.subtitle as { lang?: unknown; auto?: unknown } | null;
    if (typeof s?.lang !== 'string' || !/^[A-Za-z0-9_-]{1,60}$/.test(s.lang)) {
      return { error: 'Invalid subtitle language.' };
    }
    if (format === 'mp4') clip.subtitle = { lang: s.lang, auto: s.auto === true };
  }

  return { clip };
}

export function buildFileName(clip: Pick<ClipRequest, 'title' | 'start' | 'end' | 'format'>) {
  const words = clip.title
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  // Spread by character, because slicing the string could cut one in half.
  const title = [...words].slice(0, 60).join('') || 'clip';
  return `${title}_${clip.start}-${clip.end}.${clip.format}`;
}

/** Header value with an ASCII fallback plus the full UTF-8 name (RFC 6266). */
export function contentDisposition(fileName: string): string {
  const ascii = fileName.replace(/[^A-Za-z0-9._ -]/g, '_');
  const utf8 = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `attachment; filename="${ascii}"; filename*=UTF-8''${utf8}`;
}

/** Rough size in bytes, or null when it cannot be estimated. */
export function estimateBytes(seconds: number, format: ClipFormat, videoKbps?: number) {
  if (seconds <= 0) return null;
  if (format === 'mp3') return (seconds * 256_000) / 8;
  if (format === 'mp4' && videoKbps) return (seconds * (videoKbps + 128) * 1000) / 8;
  return null;
}
