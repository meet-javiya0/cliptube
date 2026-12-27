'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { formatBytes, formatClock } from '@/lib/format';
import type { ClipJob, JobState } from '../useClipJobs';

type Props = {
  jobs: ClipJob[];
  onRetry: (job: ClipJob) => void;
  onRemove: (job: ClipJob) => void;
};

const iconButton =
  'p-2 rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors';

function StatusIcon({ status }: { status: JobState['status'] }) {
  if (status === 'queued') return <Clock size={18} className="text-muted-foreground" />;
  if (status === 'working') return <Loader2 size={18} className="text-primary animate-spin" />;
  if (status === 'ready') return <CheckCircle2 size={18} className="text-green-500" />;
  return <AlertTriangle size={18} className="text-red-400" />;
}

function statusText(state: JobState): string {
  switch (state.status) {
    case 'queued':
      return 'Waiting for another clip to finish';
    case 'working':
      return state.percent === null ? `${state.stage}…` : `${state.stage}… ${state.percent}%`;
    case 'ready':
      return `Ready, ${formatBytes(state.size)}`;
    case 'error':
      return state.message;
  }
}

function JobRow({ job, onRetry, onRemove }: { job: ClipJob } & Omit<Props, 'jobs'>) {
  const { request, state } = job;
  const active = state.status === 'queued' || state.status === 'working';
  const details = [
    `${formatClock(request.start)} – ${formatClock(request.end)}`,
    request.format.toUpperCase(),
    request.format === 'mp4' && request.resolution ? `${request.resolution}p` : '',
  ].filter(Boolean);

  return (
    <li className="rounded-xl border border-border bg-card p-4 animate-fade-in">
      <div className="flex items-center gap-3">
        <div className="shrink-0">
          <StatusIcon status={state.status} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-foreground font-medium text-sm truncate">{request.title}</p>
          <p className="text-muted-foreground text-xs tabular-nums">{details.join(' • ')}</p>
          <p
            role="status"
            className={`text-xs mt-1 ${state.status === 'error' ? 'text-red-400' : 'text-muted-foreground'}`}
          >
            {statusText(state)}
          </p>
        </div>
        {state.status === 'ready' && (
          <a
            href={`/api/clips/${state.id}`}
            download={state.fileName}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-green-700 hover:bg-green-600 text-white font-semibold text-sm transition-colors"
          >
            <Download size={15} />
            Download
          </a>
        )}
        {state.status === 'error' && (
          <button
            type="button"
            onClick={() => onRetry(job)}
            className={iconButton}
            aria-label="Try again"
          >
            <RefreshCw size={15} />
          </button>
        )}
        <button
          type="button"
          onClick={() => onRemove(job)}
          className={iconButton}
          aria-label={active ? 'Cancel clip' : 'Remove clip'}
        >
          {active ? <X size={15} /> : <Trash2 size={15} />}
        </button>
      </div>
      {state.status === 'working' && (
        <div className="mt-3 h-1.5 w-full rounded-full bg-muted overflow-hidden">
          <div
            className={`h-full rounded-full bg-primary transition-all duration-300 ${state.percent === null ? 'w-1/4 animate-pulse' : ''}`}
            style={state.percent === null ? undefined : { width: `${state.percent}%` }}
          />
        </div>
      )}
    </li>
  );
}

export default function ClipJobList({ jobs, onRetry, onRemove }: Props) {
  if (jobs.length === 0) return null;
  return (
    <section aria-label="Your clips" className="space-y-3">
      <h2 className="text-foreground font-semibold text-[15px]">Your clips</h2>
      <ul className="space-y-3">
        {jobs.map((job) => (
          <JobRow key={job.key} job={job} onRetry={onRetry} onRemove={onRemove} />
        ))}
      </ul>
    </section>
  );
}
