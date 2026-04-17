'use client';

import React, { useState, useRef } from 'react';
import { toast } from 'sonner';
import { Link2, X, ArrowRight, AlertCircle, Loader2, Key, ChevronDown, ChevronUp } from 'lucide-react';
import { VideoMeta } from './VideoClipperClient';

function extractVideoId(url: string): string | null {
  try {
    const u = new URL(url.trim());
    if (u.hostname === 'youtu.be') return u.pathname.slice(1).split('?')[0];
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v) return v;
      const embed = u.pathname.match(/\/embed\/([^/?]+)/);
      if (embed) return embed[1];
      const shorts = u.pathname.match(/\/shorts\/([^/?]+)/);
      if (shorts) return shorts[1];
    }
    return null;
  } catch {
    return null;
  }
}

function formatViewCount(count: string): string {
  const n = parseInt(count, 10);
  if (isNaN(n)) return count;
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B views`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M views`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K views`;
  return `${n} views`;
}

function formatPublishedAt(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  } catch {
    return iso;
  }
}

function parseDuration(iso8601: string): number {
  const match = iso8601.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const h = parseInt(match[1] || '0', 10);
  const m = parseInt(match[2] || '0', 10);
  const s = parseInt(match[3] || '0', 10);
  return h * 3600 + m * 60 + s;
}

async function fetchVideoMeta(videoId: string): Promise<VideoMeta> {
  // Step 1: Always fetch basic info via oEmbed for quick initial data (optional but good for fallback)
  const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
  const oembedRes = await fetch(oembedUrl);
  
  let oembedData = { title: 'Unknown Title', author_name: 'Unknown Channel' };
  if (oembedRes.ok) {
    oembedData = await oembedRes.json();
  }

  const title: string = oembedData.title || 'Unknown Title';
  const channel: string = oembedData.author_name || 'Unknown Channel';
  const thumbnail = `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;

  // Step 2: Fetch full metadata from our internal API (using yt-dlp)
  const dataRes = await fetch(`/api/youtube-meta?videoId=${videoId}`);

  if (dataRes.ok) {
    const data = await dataRes.json();
    if (data.items && data.items.length > 0) {
      const item = data.items[0];
      const snippet = item.snippet || {};
      const contentDetails = item.contentDetails || {};
      const statistics = item.statistics || {};

      return {
        id: videoId,
        title: snippet.title || title,
        channel: snippet.channelTitle || channel,
        durationSeconds: parseDuration(contentDetails.duration || ''),
        thumbnail: snippet.thumbnails?.maxres?.url || snippet.thumbnails?.high?.url || thumbnail,
        viewCount: formatViewCount(statistics.viewCount || '0'),
        publishedAt: formatPublishedAt(snippet.publishedAt || ''),
      };
    } else if (data.error) {
      throw new Error(data.error);
    } else {
      throw new Error('Video metadata not found.');
    }
  } else {
    const errData = await dataRes.json().catch(() => ({}));
    const msg = errData?.error?.message || errData?.error || 'Failed to fetch video metadata.';
    throw new Error(msg);
  }
}

type Props = {
  onVideoLoaded: (meta: VideoMeta) => void;
};

export default function UrlInputSection({ onVideoLoaded }: Props) {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const handleClear = () => {
    setUrl('');
    setError('');
    inputRef.current?.focus();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const trimmed = url.trim();
    if (!trimmed) {
      setError('Please paste a YouTube URL to continue.');
      return;
    }
    const videoId = extractVideoId(trimmed);
    if (!videoId) {
      setError("That doesn't look like a valid YouTube URL. Try a link like youtube.com/watch?v=... or youtu.be/...");
      return;
    }
    setLoading(true);
    try {
      const meta = await fetchVideoMeta(videoId);
      toast.success('Video loaded', { description: meta.title.slice(0, 60) + (meta.title.length > 60 ? '…' : '') });
      onVideoLoaded(meta);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load video. Please try again.';
      setError(msg);
      toast.error('Failed to load video', { description: msg });
    } finally {
      setLoading(false);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text');
    if (pasted && extractVideoId(pasted)) {
      setError('');
    }
  };

  return (
    <div className="w-full animate-slide-up">
      <div className="text-center mb-6">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[hsl(var(--foreground))] mb-2">
          Clip any YouTube video
        </h1>
        <p className="text-[hsl(var(--muted-foreground))] text-base sm:text-lg max-w-xl mx-auto">
          Paste a URL, set your start and end time, then download the exact segment as MP4 or MP3.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="max-w-2xl mx-auto">
        <div
          className={`flex items-center gap-2 rounded-xl border-2 transition-all duration-200 bg-[hsl(var(--card))] px-4 py-1 ${
            error
              ? 'border-red-500/60 shadow-lg shadow-red-500/10'
              : 'border-[hsl(var(--border))] focus-within:border-[hsl(var(--primary)/0.6)] focus-within:shadow-lg focus-within:shadow-red-500/10'
          }`}
        >
          <Link2 size={18} className="text-[hsl(var(--muted-foreground))] shrink-0" />
          <input
            ref={inputRef}
            type="url"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              if (error) setError('');
            }}
            onPaste={handlePaste}
            placeholder="https://www.youtube.com/watch?v=..."
            className="flex-1 bg-transparent text-[hsl(var(--foreground))] placeholder-[hsl(var(--muted-foreground))] text-[15px] py-3 outline-none min-w-0"
            disabled={loading}
            autoComplete="off"
            spellCheck={false}
          />
          {url && !loading && (
            <button
              type="button"
              onClick={handleClear}
              className="p-1 rounded-md text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] transition-colors duration-150"
              aria-label="Clear URL"
            >
              <X size={15} />
            </button>
          )}
          <button
            type="submit"
            disabled={loading || !url.trim()}
            className="shrink-0 flex items-center gap-2 px-4 py-2 rounded-lg bg-[hsl(var(--primary))] text-white text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed hover:bg-red-500 active:scale-95 transition-all duration-150 shadow-md shadow-red-500/20"
          >
            {loading ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                <span className="hidden sm:inline">Loading…</span>
              </>
            ) : (
              <>
                <span className="hidden sm:inline">Load Video</span>
                <ArrowRight size={15} />
              </>
            )}
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2 mt-2.5 px-1 animate-fade-in">
            <AlertCircle size={14} className="text-red-400 shrink-0 mt-0.5" />
            <p className="text-red-400 text-sm">{error}</p>
          </div>
        )}

        <p className="text-center text-xs text-[hsl(var(--muted-foreground))] mt-3">
          Supports youtube.com/watch, youtu.be, YouTube Shorts, and embed links
        </p>
      </form>
    </div>
  );
}
