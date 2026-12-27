'use client';

import React, { useCallback, useState } from 'react';
import { Toaster } from 'sonner';
import type { VideoInfo } from '@/lib/clip';
import { useClipJobs } from '../useClipJobs';
import AppHeader from './AppHeader';
import ClipConfigPanel from './ClipConfigPanel';
import ClipJobList from './ClipJobList';
import HowItWorks from './HowItWorks';
import UrlInputSection from './UrlInputSection';
import VideoCard from './VideoCard';

export type Range = { start: number; end: number };

const DEFAULT_CLIP_SECONDS = 60;

export default function VideoClipperClient() {
  const [video, setVideo] = useState<VideoInfo | null>(null);
  const [range, setRange] = useState<Range>({ start: 0, end: 0 });
  const { jobs, add, retry, remove } = useClipJobs();

  const handleVideoLoaded = useCallback((info: VideoInfo, startSeconds: number) => {
    const start = startSeconds < info.durationSeconds ? startSeconds : 0;
    setVideo(info);
    setRange({ start, end: Math.min(start + DEFAULT_CLIP_SECONDS, info.durationSeconds) });
  }, []);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Toaster position="top-right" theme="dark" style={{ fontFamily: 'inherit' }} />
      <AppHeader />
      <main className="flex-1 w-full max-w-screen-xl mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-8 space-y-6">
        <UrlInputSection onVideoLoaded={handleVideoLoaded} />

        {video && (
          <div className="animate-fade-in grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
            <div className="lg:col-span-2">
              <VideoCard key={video.id} video={video} range={range} onRangeChange={setRange} />
            </div>
            <div className="lg:col-span-3">
              <ClipConfigPanel
                key={video.id}
                video={video}
                range={range}
                onRangeChange={setRange}
                onCreate={add}
              />
            </div>
          </div>
        )}

        <ClipJobList jobs={jobs} onAdd={add} onRetry={retry} onRemove={remove} />

        {!video && <HowItWorks />}
      </main>

      <footer className="border-t border-border mt-12 py-6 px-4 text-center">
        <p className="text-muted-foreground text-sm">
          ClipTube is open source and self-hosted. Respect copyright and YouTube&apos;s Terms of
          Service.
        </p>
      </footer>
    </div>
  );
}
