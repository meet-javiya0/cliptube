'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Clock, ExternalLink, Eye, PlayCircle } from 'lucide-react';
import type { VideoInfo } from '@/lib/clip';
import { formatClock, formatUploadDate, formatViews } from '@/lib/format';
import { createPlayer, type Player } from '../youtubePlayer';
import type { Range } from './VideoClipperClient';

type Props = {
  video: VideoInfo;
  range: Range;
  onRangeChange: (range: Range) => void;
};

export default function VideoCard({ video, range, onRangeChange }: Props) {
  // The YouTube player is only loaded once the user asks for it.
  const [previewing, setPreviewing] = useState(false);
  const [player, setPlayer] = useState<Player | null>(null);
  const [playerError, setPlayerError] = useState('');
  const mountRef = useRef<HTMLDivElement>(null);
  const startRef = useRef(range.start);
  useEffect(() => {
    startRef.current = range.start;
  }, [range.start]);

  useEffect(() => {
    if (!previewing || !mountRef.current) return;
    // The player replaces its target element, so give it one React does not manage.
    const target = document.createElement('div');
    mountRef.current.appendChild(target);
    let created: Player | undefined;
    let active = true;
    createPlayer(target, video.id, startRef.current, {
      onReady: () => active && created && setPlayer(created),
      onError: () => active && setPlayerError('This video cannot be previewed here.'),
    })
      .then((p) => {
        created = p;
        if (!active) p.destroy();
      })
      .catch(() => active && setPlayerError('The YouTube player could not be loaded.'));
    return () => {
      active = false;
      created?.destroy?.();
      setPlayer(null);
    };
  }, [previewing, video.id]);

  const setFromPlayer = (edge: 'start' | 'end') => {
    if (!player) return;
    const time = Math.min(Math.round(player.getCurrentTime()), video.durationSeconds);
    onRangeChange({ ...range, [edge]: time });
  };

  const edgeButton =
    'flex-1 px-3 py-2 rounded-lg border border-border text-sm font-medium text-foreground hover:bg-muted transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
  const url = `https://www.youtube.com/watch?v=${video.id}`;

  return (
    <div className="rounded-xl border border-border bg-card overflow-hidden">
      <div className="relative w-full aspect-video bg-muted">
        {previewing ? (
          <div ref={mountRef} className="absolute inset-0 [&>iframe]:w-full [&>iframe]:h-full" />
        ) : (
          <button
            type="button"
            onClick={() => setPreviewing(true)}
            className="group absolute inset-0 w-full h-full"
            aria-label="Preview video"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- already small and on a CDN */}
            <img src={video.thumbnail} alt="" className="w-full h-full object-cover" />
            <span className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/40 transition-colors">
              <PlayCircle size={52} className="text-white drop-shadow" />
            </span>
            <span className="absolute bottom-2 right-2 bg-black/80 text-white text-xs font-semibold tabular-nums px-1.5 py-0.5 rounded">
              {formatClock(video.durationSeconds)}
            </span>
          </button>
        )}
      </div>

      <div className="p-4 space-y-3">
        {previewing && (
          <div>
            <div className="flex gap-2">
              <button
                type="button"
                className={edgeButton}
                disabled={!player}
                onClick={() => setFromPlayer('start')}
              >
                Set start here
              </button>
              <button
                type="button"
                className={edgeButton}
                disabled={!player}
                onClick={() => setFromPlayer('end')}
              >
                Set end here
              </button>
            </div>
            {playerError && <p className="text-red-400 text-xs mt-2">{playerError}</p>}
          </div>
        )}
        <div>
          <h2
            className="text-foreground font-semibold text-[15px] leading-snug line-clamp-2"
            title={video.title}
          >
            {video.title}
          </h2>
          <p className="text-muted-foreground text-sm mt-1 font-medium">{video.channel}</p>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Eye size={12} /> {formatViews(video.viewCount)}
          </span>
          <span className="flex items-center gap-1.5">
            <Calendar size={12} /> {formatUploadDate(video.uploadDate)}
          </span>
          <span className="flex items-center gap-1.5">
            <Clock size={12} /> {formatClock(video.durationSeconds)} total
          </span>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-primary hover:underline"
          >
            <ExternalLink size={12} /> Open on YouTube
          </a>
        </div>
      </div>
    </div>
  );
}
