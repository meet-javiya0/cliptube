import { isVideoId } from './youtube';

export const CLIP_FORMATS = ['mp4', 'mp3', 'gif'] as const;
export type ClipFormat = (typeof CLIP_FORMATS)[number];

export const MAX_CLIP_SECONDS: Record<ClipFormat, number> = { mp4: 3600, mp3: 3600, gif: 30 };

export const MP3_BITRATES = [320, 192, 128] as const;
export const GIF_WIDTHS = [640, 480, 320] as const;
export const GIF_SPEEDS = [20, 12, 8] as const;
export const CROP_SHAPES = ['9:16', '1:1'] as const;
export const CROP_POSITIONS = ['left', 'center', 'right'] as const;
export const MAX_JOIN_CLIPS = 20;

export type Crop = {
  shape: (typeof CROP_SHAPES)[number];
  position: (typeof CROP_POSITIONS)[number];
};
export type Chapter = { title: string; start: number; end: number };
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
  chapters: Chapter[];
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
  /** MP3 bitrate in kbit/s. Best variable quality when missing. */
  mp3Kbps?: number;
  gif?: { width: number; fps: number };
  crop?: Crop;
};

export type JoinRequest = { ids: string[]; title: string };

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

  if (b.mp3Kbps !== undefined) {
    if (!oneOf(MP3_BITRATES, b.mp3Kbps)) return { error: 'Invalid MP3 quality.' };
    if (format === 'mp3') clip.mp3Kbps = b.mp3Kbps;
  }

  if (b.gif !== undefined) {
    const g = b.gif as { width?: unknown; fps?: unknown } | null;
    if (!oneOf(GIF_WIDTHS, g?.width) || !oneOf(GIF_SPEEDS, g?.fps)) {
      return { error: 'Invalid GIF size or speed.' };
    }
    if (format === 'gif') clip.gif = { width: g.width, fps: g.fps };
  }

  if (b.crop !== undefined) {
    const c = b.crop as { shape?: unknown; position?: unknown } | null;
    if (!oneOf(CROP_SHAPES, c?.shape) || !oneOf(CROP_POSITIONS, c?.position)) {
      return { error: 'Invalid crop.' };
    }
    if (format !== 'mp3') clip.crop = { shape: c.shape, position: c.position };
  }

  return { clip };
}

function oneOf<T>(values: readonly T[], value: unknown): value is T {
  return values.includes(value as T);
}

const CLIP_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** Validates a list of finished clip IDs. */
export function parseClipIds(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 100) return null;
  if (!value.every((id) => typeof id === 'string' && CLIP_ID.test(id))) return null;
  return [...new Set(value as string[])];
}

export function safeName(text: string): string {
  const words = text
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  // Spread by character, because slicing the string could cut one in half.
  return [...words].slice(0, 60).join('') || 'clip';
}

export function buildFileName(clip: Pick<ClipRequest, 'title' | 'start' | 'end' | 'format'>) {
  return `${safeName(clip.title)}_${clip.start}-${clip.end}.${clip.format}`;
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
export function estimateBytes(
  seconds: number,
  format: ClipFormat,
  videoKbps?: number,
  mp3Kbps = 256
) {
  if (seconds <= 0) return null;
  if (format === 'mp3') return (seconds * mp3Kbps * 1000) / 8;
  if (format === 'mp4' && videoKbps) return (seconds * (videoKbps + 128) * 1000) / 8;
  return null;
}
