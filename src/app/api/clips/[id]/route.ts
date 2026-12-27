import { createReadStream } from 'fs';
import { Readable } from 'stream';
import { NextRequest, NextResponse } from 'next/server';
import { contentDisposition, type ClipFormat } from '@/lib/clip';
import { deleteClip, getClip } from '@/lib/server/clips';

type Context = { params: Promise<{ id: string }> };

const MIME: Record<ClipFormat, string> = {
  mp4: 'video/mp4',
  mp3: 'audio/mpeg',
  gif: 'image/gif',
};

export async function GET(_request: NextRequest, { params }: Context) {
  const clip = getClip((await params).id);
  if (!clip) {
    return NextResponse.json({ error: 'This clip has expired. Create it again.' }, { status: 404 });
  }
  const ext = clip.fileName.split('.').pop() as ClipFormat;
  const body = Readable.toWeb(createReadStream(clip.path)) as ReadableStream<Uint8Array>;
  return new Response(body, {
    headers: {
      'Content-Type': MIME[ext],
      'Content-Length': String(clip.size),
      'Content-Disposition': contentDisposition(clip.fileName),
      'Cache-Control': 'no-store',
    },
  });
}

export async function DELETE(_request: NextRequest, { params }: Context) {
  await deleteClip((await params).id);
  return new Response(null, { status: 204 });
}

/** Lets the page check whether a clip still exists. */
export async function HEAD(_request: NextRequest, { params }: Context) {
  return new Response(null, { status: getClip((await params).id) ? 200 : 404 });
}
