import { NextRequest, NextResponse } from 'next/server';
import { MAX_JOIN_CLIPS, parseClipIds } from '@/lib/clip';
import { limiter } from '@/lib/server/clips';
import { streamJob } from '@/lib/server/event-stream';
import { joinClips } from '@/lib/server/join';

/** Joins finished clips into one file and streams its progress. */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const ids = parseClipIds(body?.ids);
  if (!ids || ids.length < 2 || ids.length > MAX_JOIN_CLIPS) {
    return NextResponse.json(
      { error: `Choose between 2 and ${MAX_JOIN_CLIPS} clips.` },
      { status: 400 }
    );
  }
  if (limiter.isFull) {
    return NextResponse.json({ error: 'The server is busy. Try again soon.' }, { status: 429 });
  }
  const title = typeof body.title === 'string' ? body.title.slice(0, 200) : '';
  return streamJob(request, (signal, emit) => joinClips(ids, title, signal, emit));
}
