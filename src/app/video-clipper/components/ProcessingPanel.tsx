'use client';

import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Download,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  FileVideo,
  FileAudio,
  Loader2,
} from 'lucide-react';
import { ProcessState } from './VideoClipperClient';

type Props = {
  state: ProcessState;
  onReset: () => void;
};

export default function ProcessingPanel({ state, onReset }: Props) {
  const [prevStatus, setPrevStatus] = useState(state.status);

  useEffect(() => {
    if (state.status === 'ready' && prevStatus !== 'ready') {
      toast.success('Clip ready!', { description: 'Your file is ready to download.' });
    }
    setPrevStatus(state.status);
  }, [state.status, prevStatus]);

  const handleDownload = () => {
    if (state.status !== 'ready') return;
    // Backend integration point: trigger real file download from state.downloadUrl
    toast.success('Download started', { description: state.fileName });
    const link = document.createElement('a');
    link.href = state.downloadUrl;
    link.download = state.fileName;
    link.click();
  };

  return (
    <div className="rounded-xl border border-[hsl(var(--border))] bg-[hsl(var(--card))] p-5 animate-slide-up">
      {/* Processing state */}
      {(state.status === 'validating' || state.status === 'processing') && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[hsl(var(--primary)/0.15)] flex items-center justify-center shrink-0">
              <Loader2 size={18} className="text-[hsl(var(--primary))] animate-spin" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[hsl(var(--foreground))] font-semibold text-sm">
                {state.status === 'validating' ? 'Validating clip range…' : state.stage}
              </p>
              <p className="text-[hsl(var(--muted-foreground))] text-xs mt-0.5">
                This usually takes 5–30 seconds depending on clip length
              </p>
            </div>
            {state.status === 'processing' && (
              <span className="text-[hsl(var(--primary))] font-bold text-sm tabular-nums shrink-0">
                {state.progress}%
              </span>
            )}
          </div>

          {/* Progress bar */}
          <div className="h-2 w-full rounded-full bg-[hsl(var(--muted))] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[hsl(var(--primary))] to-red-400 transition-all duration-500 ease-out"
              style={{
                width:
                  state.status === 'validating' ? '8%' : `${state.progress}%`,
              }}
            />
          </div>

          {/* Stage dots */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {['Fetching', 'Extracting', 'Converting', 'Packaging', 'Finalising'].map(
              (stage, i) => {
                const pctThreshold = (i + 1) * 20;
                const done =
                  state.status === 'processing' && state.progress >= pctThreshold;
                const active =
                  state.status === 'processing' &&
                  state.progress >= pctThreshold - 20 &&
                  state.progress < pctThreshold;
                return (
                  <div
                    key={`stage-dot-${stage}`}
                    className="flex items-center gap-1 text-[11px]"
                  >
                    <div
                      className={`w-1.5 h-1.5 rounded-full transition-colors duration-300 ${
                        done
                          ? 'bg-green-500'
                          : active
                          ? 'bg-[hsl(var(--primary))] pulse-ring'
                          : 'bg-[hsl(var(--border))]'
                      }`}
                    />
                    <span
                      className={
                        done
                          ? 'text-green-500'
                          : active
                          ? 'text-[hsl(var(--foreground))]'
                          : 'text-[hsl(var(--muted-foreground))]'
                      }
                    >
                      {stage}
                    </span>
                  </div>
                );
              }
            )}
          </div>
        </div>
      )}

      {/* Ready state */}
      {state.status === 'ready' && (
        <div className="space-y-4 animate-fade-in">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-green-500/15 flex items-center justify-center shrink-0">
              <CheckCircle2 size={18} className="text-green-500" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[hsl(var(--foreground))] font-semibold text-sm">
                Clip ready to download
              </p>
              <p className="text-[hsl(var(--muted-foreground))] text-xs mt-0.5 truncate">
                {state.fileName}
              </p>
            </div>
            <span className="text-[hsl(var(--muted-foreground))] text-xs tabular-nums shrink-0">
              {state.fileSize}
            </span>
          </div>

          {/* File info */}
          <div className="flex items-center gap-3 p-3 rounded-lg bg-green-500/8 border border-green-500/20">
            {state.fileName.endsWith('.mp4') ? (
              <FileVideo size={20} className="text-green-400 shrink-0" />
            ) : (
              <FileAudio size={20} className="text-green-400 shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-green-400 text-xs font-medium truncate">{state.fileName}</p>
              <p className="text-green-600 text-[11px] mt-0.5">{state.fileSize} — ready</p>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleDownload}
              className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-green-600 hover:bg-green-500 active:scale-[0.98] text-white font-semibold text-sm transition-all duration-150 shadow-lg shadow-green-500/20"
            >
              <Download size={16} />
              Download{' '}
              {state.fileName.endsWith('.mp4') ? 'MP4' : 'MP3'}
            </button>
            <button
              type="button"
              onClick={onReset}
              className="px-4 py-3 rounded-xl border border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] active:scale-[0.98] transition-all duration-150 text-sm font-medium"
              title="Clip again with different settings"
            >
              <RefreshCw size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Error state */}
      {state.status === 'error' && (
        <div className="space-y-4 animate-fade-in">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-red-500/15 flex items-center justify-center shrink-0">
              <AlertTriangle size={18} className="text-red-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[hsl(var(--foreground))] font-semibold text-sm">
                Processing failed
              </p>
              <p className="text-red-400 text-xs mt-0.5">{state.message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onReset}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg border border-[hsl(var(--border))] text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] hover:bg-[hsl(var(--muted))] transition-colors duration-150 text-sm font-medium"
          >
            <RefreshCw size={14} />
            Try again
          </button>
        </div>
      )}
    </div>
  );
}