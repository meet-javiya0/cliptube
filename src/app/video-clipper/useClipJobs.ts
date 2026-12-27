'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { ClipEvent, ClipFormat, ClipRequest, JoinRequest } from '@/lib/clip';
import { loadJobs, saveChanges } from './jobStorage';

// Each running clip keeps a connection open, and browsers allow about six per site.
const MAX_CONNECTIONS = 3;

export type JobState =
  | { status: 'queued' }
  | { status: 'working'; stage: string; percent: number | null }
  | { status: 'ready'; id: string; fileName: string; size: number }
  | { status: 'error'; message: string };

export type JobTask =
  | { kind: 'clip'; request: ClipRequest }
  | { kind: 'join'; request: JoinRequest; format: ClipFormat };

export type ClipJob = { key: string; task: JobTask; state: JobState };

async function readEvents(response: Response, onEvent: (event: ClipEvent) => void) {
  const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
  let rest = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    const lines = (rest + value).split('\n');
    rest = lines.pop() ?? '';
    for (const line of lines) if (line) onEvent(JSON.parse(line) as ClipEvent);
  }
}

function toState(event: ClipEvent): JobState {
  switch (event.type) {
    case 'queued':
      return { status: 'queued' };
    case 'progress':
      return { status: 'working', stage: event.stage, percent: event.percent };
    case 'ready':
      return { status: 'ready', id: event.id, fileName: event.fileName, size: event.size };
    case 'error':
      return { status: 'error', message: event.message };
  }
}

export function useClipJobs() {
  const [jobs, setJobs] = useState<ClipJob[]>([]);
  const [restored, setRestored] = useState(false);
  const running = useRef(new Map<string, AbortController>());
  const waiting = useRef<{ key: string; task: JobTask }[]>([]);
  const nextKey = useRef(0);
  const savedJobs = useRef<ClipJob[]>([]);

  useEffect(() => {
    let active = true;
    void loadJobs().then((saved) => {
      if (!active) return;
      setJobs((all) => [...all, ...saved]);
      setRestored(true);
    });
    const controllers = running.current;
    return () => {
      active = false;
      waiting.current = [];
      controllers.forEach((controller) => controller.abort());
    };
  }, []);

  useEffect(() => {
    if (!restored) return;
    saveChanges(savedJobs.current, jobs);
    savedJobs.current = jobs;
  }, [jobs, restored]);

  const process = useCallback(async function start(key: string, task: JobTask) {
    const controller = new AbortController();
    running.current.set(key, controller);
    const setState = (state: JobState) => {
      if (controller.signal.aborted) return;
      setJobs((all) => all.map((job) => (job.key === key ? { ...job, state } : job)));
    };

    let finished = false;
    setState({ status: 'working', stage: 'Starting', percent: null });
    try {
      const response = await fetch(task.kind === 'join' ? '/api/clips/join' : '/api/clips', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(task.request),
        signal: controller.signal,
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error ?? `Server error ${response.status}`);
      }
      await readEvents(response, (event) => {
        setState(toState(event));
        if (event.type === 'ready') toast.success('Clip ready', { description: event.fileName });
        if (event.type === 'ready' || event.type === 'error') finished = true;
      });
      if (!finished) throw new Error('The connection to the server was lost.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Something went wrong.';
      if (!finished) setState({ status: 'error', message });
    } finally {
      running.current.delete(key);
      const next = waiting.current.shift();
      if (next) void start(next.key, next.task);
    }
  }, []);

  const schedule = useCallback(
    (key: string, task: JobTask) => {
      if (running.current.size < MAX_CONNECTIONS) void process(key, task);
      else waiting.current.push({ key, task });
    },
    [process]
  );

  const add = useCallback(
    (tasks: JobTask[]) => {
      const added = tasks.map((task): ClipJob => {
        // Sortable by time, and different in every tab.
        const count = String(nextKey.current++).padStart(4, '0');
        const key = `${Date.now()}-${count}-${Math.random().toString(36).slice(2, 8)}`;
        return { key, task, state: { status: 'queued' } };
      });
      setJobs((all) => [...added.toReversed(), ...all]);
      added.forEach((job) => schedule(job.key, job.task));
    },
    [schedule]
  );

  const retry = useCallback(
    (job: ClipJob) => {
      setJobs((all) =>
        all.map((other) =>
          other.key === job.key ? { ...other, state: { status: 'queued' } } : other
        )
      );
      schedule(job.key, job.task);
    },
    [schedule]
  );

  /** Cancels a running job, or deletes the finished file from the server. */
  const remove = useCallback((job: ClipJob) => {
    waiting.current = waiting.current.filter((other) => other.key !== job.key);
    running.current.get(job.key)?.abort();
    if (job.state.status === 'ready') {
      void fetch(`/api/clips/${job.state.id}`, { method: 'DELETE' }).catch(() => {});
    }
    setJobs((all) => all.filter((other) => other.key !== job.key));
  }, []);

  return { jobs, add, retry, remove };
}
