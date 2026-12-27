'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Combine,
  Download,
  FolderArchive,
  Loader2,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { MAX_JOIN_CLIPS } from '@/lib/clip';
import { formatBytes, formatClock } from '@/lib/format';
import type { ClipJob, JobState, JobTask } from '../useClipJobs';

type Props = {
  jobs: ClipJob[];
  onAdd: (tasks: JobTask[]) => void;
  onRetry: (job: ClipJob) => void;
  onRemove: (job: ClipJob) => void;
};

type ReadyJob = ClipJob & { state: Extract<JobState, { status: 'ready' }> };

const iconButton =
  'p-2 rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-muted transition-colors';
const toolButton =
  'flex items-center gap-2 px-3 py-2 rounded-lg border border-border text-sm font-medium text-foreground hover:bg-muted transition-colors';

const formatOf = (task: JobTask) => (task.kind === 'join' ? task.format : task.request.format);
const isReady = (job: ClipJob): job is ReadyJob => job.state.status === 'ready';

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

function describe(task: JobTask): string {
  if (task.kind === 'join') {
    return `${task.request.ids.length} clips joined • ${task.format.toUpperCase()}`;
  }
  const { start, end, format, resolution, mp3Kbps, gif, crop } = task.request;
  return [
    `${formatClock(start)} – ${formatClock(end)}`,
    format.toUpperCase(),
    format === 'mp4' && resolution ? `${resolution}p` : '',
    mp3Kbps ? `${mp3Kbps} kbit/s` : '',
    gif ? `${gif.width}px` : '',
    crop ? crop.shape : '',
  ]
    .filter(Boolean)
    .join(' • ');
}

type RowProps = {
  job: ClipJob;
  selected?: boolean;
  onSelect: () => void;
  onRetry: (job: ClipJob) => void;
  onRemove: (job: ClipJob) => void;
};

/** `selected` is undefined when there is nothing to choose between. */
function JobRow({ job, selected, onSelect, onRetry, onRemove }: RowProps) {
  const { task, state } = job;
  const active = state.status === 'queued' || state.status === 'working';

  return (
    <li className="rounded-xl border border-border bg-card p-4 animate-fade-in">
      <div className="flex items-center gap-3">
        <div className="shrink-0">
          {selected === undefined ? (
            <StatusIcon status={state.status} />
          ) : (
            <input
              type="checkbox"
              checked={selected}
              onChange={onSelect}
              className="block w-4.5 h-4.5 accent-green-600"
              aria-label={`Select ${task.request.title}`}
            />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-foreground font-medium text-sm truncate">{task.request.title}</p>
          <p className="text-muted-foreground text-xs tabular-nums">{describe(task)}</p>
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

export default function ClipJobList({ jobs, onAdd, onRetry, onRemove }: Props) {
  const [unselected, setUnselected] = useState<ReadonlySet<string>>(new Set());
  if (jobs.length === 0) return null;

  const ready = jobs.filter(isReady);
  const canSelect = ready.length > 1;
  // The list shows the newest clip first; files are saved and joined in the order they were made.
  const chosen = ready.filter((job) => !unselected.has(job.key)).toReversed();
  const joinFormat = chosen[0] && formatOf(chosen[0].task);
  const canJoin =
    chosen.length > 1 &&
    chosen.length <= MAX_JOIN_CLIPS &&
    joinFormat !== 'gif' &&
    chosen.every((job) => formatOf(job.task) === joinFormat);

  const toggle = (key: string) => {
    const next = new Set(unselected);
    if (!next.delete(key)) next.add(key);
    setUnselected(next);
  };

  const handleJoin = () => {
    const ids = chosen.map((job) => job.state.id);
    const title = chosen[0].task.request.title;
    onAdd([{ kind: 'join', request: { ids, title }, format: joinFormat }]);
  };

  return (
    <section aria-label="Your clips" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 min-h-10">
        <h2 className="text-foreground font-semibold text-[15px]">Your clips</h2>
        {canSelect && chosen.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {canJoin && (
              <button type="button" onClick={handleJoin} className={toolButton}>
                <Combine size={15} /> Join {chosen.length} {joinFormat.toUpperCase()}s
              </button>
            )}
            <a
              href={`/api/clips/archive?ids=${chosen.map((job) => job.state.id).join(',')}`}
              download
              className={toolButton}
            >
              <FolderArchive size={15} /> Download {chosen.length} as ZIP
            </a>
          </div>
        )}
      </div>
      <ul className="space-y-3">
        {jobs.map((job) => (
          <JobRow
            key={job.key}
            job={job}
            selected={canSelect && isReady(job) ? !unselected.has(job.key) : undefined}
            onSelect={() => toggle(job.key)}
            onRetry={onRetry}
            onRemove={onRemove}
          />
        ))}
      </ul>
    </section>
  );
}
