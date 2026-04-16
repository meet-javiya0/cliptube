'use client';

import React, { useState, useCallback } from 'react';
import { Toaster } from 'sonner';
import AppHeader from './AppHeader';
import UrlInputSection from './UrlInputSection';
import VideoMetaCard from './VideoMetaCard';
import ClipConfigPanel from './ClipConfigPanel';
import ProcessingPanel from './ProcessingPanel';
import HowItWorks from './HowItWorks';

export type VideoMeta = {
  id: string;
  title: string;
  channel: string;
  durationSeconds: number;
  thumbnail: string;
  viewCount: string;
  publishedAt: string;
};

export type VideoFormat = {
  itag: number;
  qualityLabel: string;
  mimeType: string;
  width: number;
  height: number;
  hasAudio: boolean;
  type: 'muxed' | 'video';
  bitrate: number;
};

export type ClipJob = {
  startSeconds: number;
  endSeconds: number;
  format: 'mp4' | 'mp3';
  videoItag?: number;
  audioItag?: number;
};

export type ProcessState =
  | { status: 'idle' }
  | { status: 'validating' }
  | { status: 'processing'; progress: number; stage: string }
  | { status: 'ready'; downloadUrl: string; fileName: string; fileSize: string }
  | { status: 'error'; message: string };

export default function VideoClipperClient() {
  const [videoMeta, setVideoMeta] = useState<VideoMeta | null>(null);
  const [clipJob, setClipJob] = useState<ClipJob | null>(null);
  const [processState, setProcessState] = useState<ProcessState>({ status: 'idle' });
  const [availableFormats, setAvailableFormats] = useState<VideoFormat[]>([]);
  const [bestAudioItag, setBestAudioItag] = useState<number | null>(null);
  const [bestAudioBitrate, setBestAudioBitrate] = useState(0);

  const handleVideoLoaded = useCallback((meta: VideoMeta) => {
    setVideoMeta(meta);
    setClipJob(null);
    setProcessState({ status: 'idle' });

    // Fetch available quality formats
    fetch(`/api/formats?videoId=${meta.id}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.formats) {
          setAvailableFormats(data.formats);
          setBestAudioItag(data.bestAudioItag ?? null);
          setBestAudioBitrate(data.bestAudioBitrate ?? 0);
        }
      })
      .catch(() => {
        setAvailableFormats([]);
        setBestAudioItag(null);
      });
  }, []);

  const handleClipSubmit = useCallback((job: ClipJob) => {
    setClipJob(job);
    setProcessState({ status: 'idle' });
  }, []);

  const handleProcessStart = useCallback(
    async (job: ClipJob) => {
      if (!videoMeta) return;

      const safeTitle = videoMeta.title
        .replace(/[^a-z0-9]/gi, '_')
        .toLowerCase()
        .slice(0, 40);
      const ext = job.format === 'mp4' ? 'mp4' : 'mp3';
      const fileName = `cliptube_${safeTitle}_${job.startSeconds}-${job.endSeconds}.${ext}`;

      setProcessState({ status: 'validating' });

      // Animate progress stages while the real fetch is in-flight
      const stages =
        job.format === 'mp4'
          ? [
              { label: 'Fetching video & audio streams…', pct: 10 },
              { label: 'Merging streams…', pct: 30 },
              { label: 'Trimming segment…', pct: 55 },
              { label: 'Encoding clip…', pct: 75 },
              { label: 'Packaging MP4…', pct: 90 },
            ]
          : [
              { label: 'Fetching audio stream…', pct: 15 },
              { label: 'Extracting segment…', pct: 35 },
              { label: 'Converting to MP3…', pct: 65 },
              { label: 'Finalising…', pct: 85 },
            ];

      let stageIdx = 0;
      let animationStopped = false;

      const tick = () => {
        if (animationStopped) return;
        const stage = stages[stageIdx];
        setProcessState({ status: 'processing', progress: stage.pct, stage: stage.label });
        stageIdx++;
        if (stageIdx < stages.length) {
          setTimeout(tick, 1200 + Math.random() * 800);
        }
      };
      setTimeout(tick, 400);

      try {
        const params = new URLSearchParams({
          videoId: videoMeta.id,
          format: job.format,
          start: String(job.startSeconds),
          end: String(job.endSeconds),
          fileName,
        });
        if (job.videoItag) params.set('videoItag', String(job.videoItag));
        if (job.audioItag) params.set('audioItag', String(job.audioItag));

        const response = await fetch(`/api/clip?${params.toString()}`);

        animationStopped = true;

        if (!response.ok) {
          const errData = await response.json().catch(() => ({ error: 'Download failed' }));
          setProcessState({
            status: 'error',
            message: errData.error || `Server error ${response.status}`,
          });
          return;
        }

        // Convert the streamed response to a blob and create an object URL
        const blob = await response.blob();
        const blobUrl = URL.createObjectURL(blob);
        const sizeMB = (blob.size / (1024 * 1024)).toFixed(1);

        setProcessState({
          status: 'ready',
          downloadUrl: blobUrl,
          fileName,
          fileSize: `${sizeMB} MB`,
        });
      } catch (err: unknown) {
        animationStopped = true;
        const message = err instanceof Error ? err.message : 'Network error — please try again';
        setProcessState({ status: 'error', message });
      }
    },
    [videoMeta]
  );

  const handleReset = useCallback(() => {
    // Revoke any existing blob URL to free memory
    if (processState.status === 'ready' && processState.downloadUrl.startsWith('blob:')) {
      URL.revokeObjectURL(processState.downloadUrl);
    }
    setProcessState({ status: 'idle' });
  }, [processState]);

  return (
    <div className="min-h-screen bg-[hsl(var(--background))] flex flex-col">
      <Toaster
        position="bottom-right"
        toastOptions={{
          style: {
            background: 'hsl(240 10% 8%)',
            border: '1px solid hsl(var(--border))',
            color: 'hsl(var(--foreground))',
            fontFamily: 'DM Sans, sans-serif',
          },
        }}
      />
      <AppHeader />
      <main className="flex-1 w-full max-w-screen-xl mx-auto px-4 sm:px-6 lg:px-8 xl:px-10 py-8 space-y-6">
        <UrlInputSection onVideoLoaded={handleVideoLoaded} />

        {videoMeta && (
          <div className="animate-fade-in grid grid-cols-1 lg:grid-cols-5 gap-6">
            <div className="lg:col-span-2">
              <VideoMetaCard meta={videoMeta} />
            </div>
            <div className="lg:col-span-3 space-y-4">
              <ClipConfigPanel
                meta={videoMeta}
                onClipChange={handleClipSubmit}
                onProcess={handleProcessStart}
                processState={processState}
                availableFormats={availableFormats}
                bestAudioItag={bestAudioItag}
                bestAudioBitrate={bestAudioBitrate}
              />
              {(processState.status === 'processing' ||
                processState.status === 'ready' ||
                processState.status === 'error') && (
                <ProcessingPanel
                  state={processState}
                  onReset={handleReset}
                />
              )}
            </div>
          </div>
        )}

        {!videoMeta && <HowItWorks />}
      </main>

      <footer className="border-t border-[hsl(var(--border))] mt-12 py-6 text-center">
        <p className="text-[hsl(var(--muted-foreground))] text-sm">
          ClipTube — for personal use only. Respect copyright and YouTube&apos;s Terms of Service.
        </p>
      </footer>
    </div>
  );
}