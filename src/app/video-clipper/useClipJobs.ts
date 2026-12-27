'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { ClipEvent, ClipRequest } from '@/lib/clip';

// Each running clip keeps a connection open, and browsers allow about six per site.
const MAX_CONNECTIONS = 3;

export type JobState =
  | { status: 'queued' }
  | { status: 'working'; stage: string; percent: number | null }
  | { status: 'ready'; id: string; fileName: string; size: number }
  | { status: 'error'; message: string };

export type ClipJob = { key: string; request: ClipRequest; state: JobState };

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
  const running = useRef(new Map<string, AbortController>());
  const waiting = useRef<{ key: string; request: ClipRequest }[]>([]);
  const nextKey = useRef(0);

  useEffect(() => {
    const controllers = running.current;
    return () => {
      waiting.current = [];
      controllers.forEach((controller) => controller.abort());
    };
  }, []);

  const process = useCallback(async function start(key: string, request: ClipRequest) {
    const controller = new AbortController();
    running.current.set(key, controller);
    const setState = (state: JobState) => {
      if (controller.signal.aborted) return;
      setJobs((all) => all.map((job) => (job.key === key ? { ...job, state } : job)));
    };

    let finished = false;
    setState({ status: 'working', stage: 'Starting', percent: null });
    try {
      const response = await fetch('/api/clips', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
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
      if (next) void start(next.key, next.request);
    }
  }, []);

  const schedule = useCallback(
    (key: string, request: ClipRequest) => {
      if (running.current.size < MAX_CONNECTIONS) void process(key, request);
      else waiting.current.push({ key, request });
    },
    [process]
  );

  const add = useCallback(
    (request: ClipRequest) => {
      const key = String(nextKey.current++);
      setJobs((all) => [{ key, request, state: { status: 'queued' } }, ...all]);
      schedule(key, request);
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
      schedule(job.key, job.request);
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
