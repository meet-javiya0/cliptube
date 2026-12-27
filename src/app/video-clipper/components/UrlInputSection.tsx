'use client';

import React, { useRef, useState } from 'react';
import { AlertCircle, ArrowRight, Link2, Loader2, X } from 'lucide-react';
import type { VideoInfo } from '@/lib/clip';
import { parseYouTubeUrl } from '@/lib/youtube';

type Props = {
  onVideoLoaded: (video: VideoInfo, startSeconds: number) => void;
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
    const target = parseYouTubeUrl(url);
    if (!target) {
      setError("That doesn't look like a YouTube video link. Try youtube.com/watch?v=...");
      return;
    }
    setError('');
    setLoading(true);
    try {
      const response = await fetch(`/api/video?id=${target.videoId}`);
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error ?? 'Could not load this video.');
      onVideoLoaded(body as VideoInfo, target.startSeconds);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load this video.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full animate-slide-up">
      <div className="text-center mb-6">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[hsl(var(--foreground))] mb-2">
          Clip any YouTube video
        </h1>
        <p className="text-[hsl(var(--muted-foreground))] text-base sm:text-lg max-w-xl mx-auto">
          Paste a URL, set your start and end time, then download the exact segment as MP4, MP3 or
          GIF.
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
            type="text"
            inputMode="url"
            aria-label="YouTube URL"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              if (error) setError('');
            }}
            placeholder="https://www.youtube.com/watch?v=..."
            className="flex-1 bg-transparent text-[hsl(var(--foreground))] placeholder-[hsl(var(--muted-foreground))] text-[15px] py-3 outline-hidden min-w-0"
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
          <div role="alert" className="flex items-start gap-2 mt-2.5 px-1 animate-fade-in">
            <AlertCircle size={14} className="text-red-400 shrink-0 mt-0.5" />
            <p className="text-red-400 text-sm">{error}</p>
          </div>
        )}

        <p className="text-center text-xs text-[hsl(var(--muted-foreground))] mt-3">
          Supports watch, youtu.be, Shorts, live and embed links, including ?t= timestamps
        </p>
      </form>
    </div>
  );
}
