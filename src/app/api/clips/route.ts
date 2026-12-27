import { NextRequest, NextResponse } from 'next/server';
import { parseClipRequest, type ClipEvent } from '@/lib/clip';
import { createClip, limiter } from '@/lib/server/clips';
import { logError, toUserError } from '@/lib/server/errors';

/** Creates a clip. Streams one JSON event per line; closing the connection cancels the job. */
export async function POST(request: NextRequest) {
  // Requiring JSON makes browsers block this request when it comes from another website.
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return NextResponse.json({ error: 'Send the request as JSON.' }, { status: 415 });
  }
  const parsed = parseClipRequest(await request.json().catch(() => null));
  if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  if (limiter.isFull) {
    return NextResponse.json({ error: 'The server is busy. Try again soon.' }, { status: 429 });
  }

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
        await createClip(parsed.clip, cancel.signal, emit);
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
