import type { Chapter, Quality, SubtitleTrack, VideoInfo } from '../clip';
import { UserError } from './errors';
import { Limiter } from './limiter';
import { run } from './process';

type YtDlpFormat = {
  vcodec?: string;
  protocol?: string;
  width?: number | null;
  height?: number | null;
  tbr?: number | null;
};
type YtDlpTracks = Record<string, { name?: string }[]>;
export type YtDlpInfo = {
  id: string;
  title?: string;
  channel?: string;
  uploader?: string;
  duration?: number | null;
  thumbnail?: string;
  view_count?: number | null;
  upload_date?: string | null;
  live_status?: string;
  formats?: YtDlpFormat[];
  subtitles?: YtDlpTracks;
  automatic_captions?: YtDlpTracks;
  chapters?: { title?: string; start_time?: number; end_time?: number }[] | null;
};

function listQualities(formats: YtDlpFormat[]): Quality[] {
  const best = new Map<number, number>();
  for (const f of formats) {
    if (!f.vcodec || f.vcodec === 'none' || !f.width || !f.height) continue;
    // The short side, so that vertical videos are labelled correctly.
    const resolution = Math.min(f.width, f.height);
    if (resolution < 100) continue;
    best.set(resolution, Math.max(best.get(resolution) ?? 0, f.tbr ?? 0));
  }
  return [...best]
    .map(([resolution, kbps]) => ({ resolution, kbps }))
    .sort((a, b) => b.resolution - a.resolution);
}

function listSubtitles(info: YtDlpInfo): SubtitleTrack[] {
  const name = (tracks: { name?: string }[], lang: string) => tracks[0]?.name || lang;
  const manual = Object.entries(info.subtitles ?? {})
    .filter(([lang]) => lang !== 'live_chat')
    .map(([lang, tracks]) => ({ lang, name: name(tracks, lang), auto: false }));
  // Auto captions are offered in 100+ machine translations; keep only the spoken language.
  const auto = Object.entries(info.automatic_captions ?? {})
    .filter(([lang]) => lang.endsWith('-orig'))
    .map(([lang, tracks]) => ({
      lang,
      name: `${name(tracks, lang).replace(/\s*\(Original\)$/i, '')} (auto-generated)`,
      auto: true,
    }));
  return [...manual, ...auto];
}

function listChapters(info: YtDlpInfo, duration: number): Chapter[] {
  return (info.chapters ?? [])
    .map((chapter, i) => ({
      title: chapter.title || `Chapter ${i + 1}`,
      start: Math.round(chapter.start_time ?? 0),
      end: Math.min(Math.round(chapter.end_time ?? duration), duration),
    }))
    .filter((chapter) => chapter.end > chapter.start);
}

export function toVideoInfo(info: YtDlpInfo): VideoInfo {
  if (info.live_status === 'is_live' || info.live_status === 'is_upcoming') {
    throw new UserError('Live and upcoming videos cannot be clipped until they have ended.', 409);
  }
  if (!info.duration) throw new UserError('This video has no known duration.', 422);

  return {
    id: info.id,
    title: info.title || 'Untitled video',
    channel: info.channel || info.uploader || 'Unknown channel',
    durationSeconds: Math.floor(info.duration),
    thumbnail: `https://i.ytimg.com/vi/${info.id}/hqdefault.jpg`,
    viewCount: info.view_count ?? null,
    uploadDate: info.upload_date ?? null,
    qualities: listQualities(info.formats ?? []),
    subtitles: listSubtitles(info),
    chapters: listChapters(info, Math.floor(info.duration)),
  };
}

const CACHE_MS = 10 * 60_000;
const CACHE_SIZE = 100;

type Cached = { info: VideoInfo; expires: number };
const store = globalThis as typeof globalThis & {
  __videoCache?: Map<string, Cached>;
  __videoLimiter?: Limiter;
};
const cache = (store.__videoCache ??= new Map());
const limiter = (store.__videoLimiter ??= new Limiter(2, 10));

function getCached(videoId: string): VideoInfo | undefined {
  const entry = cache.get(videoId);
  return entry && entry.expires > Date.now() ? entry.info : undefined;
}

export async function getVideoInfo(videoId: string, signal: AbortSignal): Promise<VideoInfo> {
  const cached = getCached(videoId);
  if (cached) return cached;
  return limiter.run(async () => {
    // Another request may have loaded the same video while this one was waiting.
    const loaded = getCached(videoId);
    if (loaded) return loaded;
    const info = await fetchVideoInfo(videoId, signal);
    cache.delete(videoId);
    cache.set(videoId, { info, expires: Date.now() + CACHE_MS });
    if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value!);
    return info;
  }, signal);
}

async function fetchVideoInfo(videoId: string, signal: AbortSignal): Promise<VideoInfo> {
  const stdout = await run(
    'yt-dlp',
    ['-j', '--no-playlist', '--', `https://www.youtube.com/watch?v=${videoId}`],
    { signal: AbortSignal.any([signal, AbortSignal.timeout(60_000)]) }
  );
  return toVideoInfo(JSON.parse(stdout) as YtDlpInfo);
}
