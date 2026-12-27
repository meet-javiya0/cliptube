import { NextRequest, NextResponse } from 'next/server';
import { parseClipRequest } from '@/lib/clip';
import { createClip, limiter } from '@/lib/server/clips';
import { streamJob } from '@/lib/server/event-stream';

/** Creates a clip and streams its progress. */
export async function POST(request: NextRequest) {
  const parsed = parseClipRequest(await request.json().catch(() => null));
  if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
  if (limiter.isFull) {
    return NextResponse.json({ error: 'The server is busy. Try again soon.' }, { status: 429 });
  }
  return streamJob(request, (signal, emit) => createClip(parsed.clip, signal, emit));
}
