import { createReadStream, type ReadStream } from 'fs';
import { Readable } from 'stream';
import { NextRequest, NextResponse } from 'next/server';
import { ZipFile } from 'yazl';
import { contentDisposition, parseClipIds } from '@/lib/clip';
import { holdClips } from '@/lib/server/clips';

/** Downloads several finished clips as one ZIP file: ?ids=a,b,c */
export async function GET(request: NextRequest) {
  const ids = parseClipIds(request.nextUrl.searchParams.get('ids')?.split(','));
  if (!ids) return NextResponse.json({ error: 'Choose at least one clip.' }, { status: 400 });
  const held = holdClips(ids);
  if (!held) return NextResponse.json({ error: 'One of the clips has expired.' }, { status: 404 });

  const zip = new ZipFile();
  const output = zip.outputStream as Readable;
  let current: ReadStream | undefined;
  const used = new Set<string>();
  for (const { path, fileName, size } of held.files) {
    const dot = fileName.lastIndexOf('.');
    let name = fileName;
    for (let n = 2; used.has(name); n++) {
      name = `${fileName.slice(0, dot)}-${n}${fileName.slice(dot)}`;
    }
    used.add(name);
    // Media files are already compressed.
    zip.addReadStreamLazy(name, { compress: false, size }, (callback) => {
      current = createReadStream(path);
      current.once('error', (err) => output.destroy(err));
      callback(null, current);
    });
  }
  zip.on('error', (err) => output.destroy(err as Error));
  // Also runs when the browser cancels the download.
  output.once('close', () => {
    current?.destroy();
    held.release();
  });
  zip.end();

  return new Response(Readable.toWeb(output) as ReadableStream<Uint8Array>, {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': contentDisposition('cliptube-clips.zip'),
      'Cache-Control': 'no-store',
    },
  });
}
