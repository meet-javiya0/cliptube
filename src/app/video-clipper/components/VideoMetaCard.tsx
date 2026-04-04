'use client';

import React, { useState } from 'react';
import AppImage from '@/components/ui/AppImage';
import { VideoMeta } from './VideoClipperClient';
import { Eye, Calendar, Clock, ExternalLink, PlayCircle } from 'lucide-react';

function formatDuration(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

type Props = { meta: VideoMeta };

export default function VideoMetaCard({ meta }: Props) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] overflow-hidden h-full flex flex-col">
      {/* Thumbnail */}
      <div className="relative w-full aspect-video bg-[hsl(var(--muted))] group">
        {!imgError ? (
          <AppImage
            src={meta.thumbnail}
            alt={`Thumbnail for ${meta.title}`}
            fill
            className="object-cover"
            onError={() => setImgError(true)}
            sizes="(max-width: 1024px) 100vw, 40vw"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-[hsl(var(--muted))]">
            <PlayCircle size={48} className="text-[hsl(var(--muted-foreground))]" />
          </div>
        )}
        {/* Duration badge */}
        <span className="absolute bottom-2 right-2 bg-black/80 text-white text-xs font-semibold tabular-nums px-1.5 py-0.5 rounded">
          {formatDuration(meta.durationSeconds)}
        </span>
        {/* Play overlay */}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors duration-200 flex items-center justify-center">
          <a
            href={`https://www.youtube.com/watch?v=${meta.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 bg-black/70 rounded-full p-3 hover:scale-110 active:scale-95 transition-transform"
            aria-label="Open on YouTube"
          >
            <PlayCircle size={32} className="text-white" />
          </a>
        </div>
      </div>

      {/* Meta info */}
      <div className="p-4 flex flex-col gap-3 flex-1">
        <div>
          <h2
            className="text-[hsl(var(--foreground))] font-semibold text-[15px] leading-snug line-clamp-2"
            title={meta.title}
          >
            {meta.title}
          </h2>
          <p className="text-[hsl(var(--muted-foreground))] text-sm mt-1 font-medium">
            {meta.channel}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="flex items-center gap-1.5 text-xs text-[hsl(var(--muted-foreground))]">
            <Eye size={12} className="shrink-0" />
            <span>{meta.viewCount}</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-[hsl(var(--muted-foreground))]">
            <Calendar size={12} className="shrink-0" />
            <span>{meta.publishedAt}</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-[hsl(var(--muted-foreground))]">
            <Clock size={12} className="shrink-0" />
            <span>{formatDuration(meta.durationSeconds)} total</span>
          </div>
          <a
            href={`https://www.youtube.com/watch?v=${meta.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-xs text-[hsl(var(--primary))] hover:underline"
          >
            <ExternalLink size={12} className="shrink-0" />
            <span>Open on YouTube</span>
          </a>
        </div>

        {/* Video ID badge */}
        <div className="mt-auto pt-2 border-t border-[hsl(var(--border))]">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[hsl(var(--muted-foreground))]">Video ID</span>
            <span className="font-mono text-xs text-[hsl(var(--muted-foreground))] bg-[hsl(var(--muted))] px-2 py-0.5 rounded select-all">
              {meta.id}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}