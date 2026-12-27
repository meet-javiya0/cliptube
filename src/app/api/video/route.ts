import { NextRequest, NextResponse } from 'next/server';
import { logError, toUserError } from '@/lib/server/errors';
import { fetchVideoInfo } from '@/lib/server/video';
import { isVideoId } from '@/lib/youtube';

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get('id');
  if (!isVideoId(id)) return NextResponse.json({ error: 'Invalid video ID.' }, { status: 400 });

  try {
    return NextResponse.json(await fetchVideoInfo(id, request.signal));
  } catch (err) {
    if (!request.signal.aborted) logError('video', err);
    const { message, status } = toUserError(err, 'Could not load this video.');
    return NextResponse.json({ error: message }, { status });
  }
}
