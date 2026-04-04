import { NextRequest, NextResponse } from 'next/server';
import { Innertube } from 'youtubei.js';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const videoId = searchParams.get('videoId');
  const format = searchParams.get('format') as 'mp4' | 'mp3' | null;
  const startSeconds = parseInt(searchParams.get('start') || '0', 10);
  const endSeconds = parseInt(searchParams.get('end') || '0', 10);
  const fileName = searchParams.get('fileName') || `cliptube_clip.${format}`;

  if (!videoId || !format) {
    return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 });
  }

  try {
    const yt = await Innertube.create({ cache: undefined, generate_session_locally: true });

    // Get streaming data using InnerTube — no format lookup errors
    const streamingFormat = await yt.getStreamingData(videoId, {
      type: format === 'mp3' ? 'audio' : 'video+audio',
      quality: 'best',
      format: format === 'mp3' ? undefined : 'mp4',
    });

    if (!streamingFormat || !streamingFormat.url) {
      // Fallback: try audio-only for mp4 if video+audio not available
      const fallback = await yt.getStreamingData(videoId, {
        type: 'audio',
        quality: 'best',
      });

      if (!fallback || !fallback.url) {
        return NextResponse.json(
          { error: 'No streamable format found for this video' },
          { status: 404 }
        );
      }

      return await proxyStream(fallback.url, fileName, format, startSeconds, endSeconds, 0);
    }

    // Get video info for duration (used for byte-range clipping)
    let totalDuration = 0;
    try {
      const info = await yt.getBasicInfo(videoId);
      totalDuration = info.basic_info?.duration ?? 0;
    } catch {
      // Non-fatal — byte-range trimming just won't apply
    }

    return await proxyStream(
      streamingFormat.url,
      fileName,
      format,
      startSeconds,
      endSeconds,
      totalDuration,
      (streamingFormat as any).content_length
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[clip API error]', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function proxyStream(
  mediaUrl: string,
  fileName: string,
  format: 'mp4' | 'mp3',
  startSeconds: number,
  endSeconds: number,
  totalDuration: number,
  contentLength?: string | number
) {
  const headers: HeadersInit = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    Referer: 'https://www.youtube.com/',
    Origin: 'https://www.youtube.com',
  };

  // Apply byte-range trimming if we have enough info
  if (
    totalDuration > 0 &&
    contentLength &&
    startSeconds >= 0 &&
    endSeconds > startSeconds
  ) {
    const totalBytes = parseInt(String(contentLength), 10);
    const startByte = Math.floor((startSeconds / totalDuration) * totalBytes);
    const endByte = Math.min(
      Math.floor((endSeconds / totalDuration) * totalBytes) - 1,
      totalBytes - 1
    );
    if (startByte < endByte) {
      headers['Range'] = `bytes=${startByte}-${endByte}`;
    }
  }

  const mediaRes = await fetch(mediaUrl, { headers });

  if (!mediaRes.ok && mediaRes.status !== 206) {
    return NextResponse.json(
      { error: `Failed to fetch media stream: ${mediaRes.status}` },
      { status: 502 }
    );
  }

  const contentType = format === 'mp3' ? 'audio/mpeg' : 'video/mp4';

  return new NextResponse(mediaRes.body, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="${encodeURIComponent(fileName)}"`,
      'Cache-Control': 'no-store',
      ...(mediaRes.headers.get('Content-Length')
        ? { 'Content-Length': mediaRes.headers.get('Content-Length')! }
        : {}),
    },
  });
}
