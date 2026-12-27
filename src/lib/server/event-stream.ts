import type { ClipEvent } from '../clip';
import type { Emit } from './clips';
import { logError, toUserError } from './errors';

/** Runs a job and streams one JSON event per line. Closing the connection cancels the job. */
export function streamJob(
  request: Request,
  job: (signal: AbortSignal, emit: Emit) => Promise<void>
): Response {
  const cancel = new AbortController();
  request.signal.addEventListener('abort', () => cancel.abort(), { once: true });
  if (request.signal.aborted) cancel.abort();
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (event: ClipEvent) => {
        if (!cancel.signal.aborted) {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        }
      };
      try {
        await job(cancel.signal, emit);
      } catch (err) {
        if (cancel.signal.aborted) return;
        logError('clip', err);
        emit({ type: 'error', message: toUserError(err, 'Could not create this clip.').message });
      }
      if (!cancel.signal.aborted) controller.close();
    },
    cancel() {
      cancel.abort();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      'X-Accel-Buffering': 'no',
    },
  });
}
