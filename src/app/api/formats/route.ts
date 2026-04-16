import { NextRequest, NextResponse } from 'next/server';
import { Innertube, Platform } from 'youtubei.js';



export type VideoFormat = {
  itag: number;
  qualityLabel: string;
  mimeType: string;
  width: number;
  height: number;
  hasAudio: boolean;
  type: 'muxed' | 'video';
  bitrate: number; // in bits per second
};

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const videoId = searchParams.get('videoId');

  if (!videoId) {
    return NextResponse.json(
      { error: 'Missing videoId parameter' },
      { status: 400 }
    );
  }

  try {
    // Fallback chain for clients to bypass parser/decipher errors
    const clientTypes = ['ANDROID', 'ANDROID_MUSIC', 'TVHTML5', 'WEB'] as const;
    let yt: any;
    let sd: any;
    let activeClient: string = '';

    for (const client of clientTypes) {
      try {
        console.log(`[formats] Attempting with client: ${client}`);
        yt = await Innertube.create({
          client_type: client as any,
          generate_session_locally: true,
          enable_session_cache: true,
        });
        const info = await yt.getBasicInfo(videoId);
        sd = info.streaming_data;
        if (sd) {
          activeClient = client;
          break;
        }
      } catch (err: any) {
        console.warn(`[formats] Client ${client} failed:`, err.message || err);
      }
    }

    if (!sd || !yt) {
      return NextResponse.json(
        { error: 'Failed to initialize session with any YouTube client.' },
        { status: 500 }
      );
    }

    console.log(`[formats] Using ${activeClient} client session.`);

    if (!sd) {
      return NextResponse.json(
        { error: 'No streaming data available for this video.' },
        { status: 404 }
      );
    }

    const formats: VideoFormat[] = [];
    const seenQualities = new Set<string>();

    // Muxed formats (video+audio already combined — usually only 360p)
    if (sd.formats) {
      for (const f of (sd.formats as any[])) {
        if (!f.quality_label || !f.mime_type?.startsWith('video/mp4')) continue;
        const key = f.quality_label;
        if (seenQualities.has(key)) continue;
        seenQualities.add(key);
        formats.push({
          itag: f.itag,
          qualityLabel: f.quality_label,
          mimeType: f.mime_type?.split(';')[0] || 'video/mp4',
          width: f.width || 0,
          height: f.height || 0,
          hasAudio: true,
          type: 'muxed',
          bitrate: f.bitrate || 0,
        });
      }
    }

    // Adaptive video-only formats (will be merged with audio by the clip API)
    if (sd.adaptive_formats) {
      const videoFormats = (sd.adaptive_formats as any[]).filter(
        (f: any) =>
          f.mime_type?.startsWith('video/mp4') &&
          f.quality_label &&
          f.width &&
          f.height
      );

      for (const f of videoFormats) {
        const key = f.quality_label!;
        if (seenQualities.has(key)) continue;
        seenQualities.add(key);
        formats.push({
          itag: f.itag,
          qualityLabel: key,
          mimeType: f.mime_type?.split(';')[0] || 'video/mp4',
          width: f.width || 0,
          height: f.height || 0,
          hasAudio: false,
          type: 'video',
          bitrate: f.bitrate || 0,
        });
      }
    }

    // Sort by resolution descending
    formats.sort((a, b) => b.height - a.height);

    // Also find the best audio itag (mp4/m4a) for merging
    let bestAudioItag: number | null = null;
    let bestAudioBitrate = 0;
    if (sd.adaptive_formats) {
      const audioFormats = (sd.adaptive_formats as any[])
        .filter((f: any) => f.mime_type?.startsWith('audio/mp4'))
        .sort((a: any, b: any) => (b.bitrate || 0) - (a.bitrate || 0));
      if (audioFormats.length > 0) {
        bestAudioItag = audioFormats[0].itag;
        bestAudioBitrate = audioFormats[0].bitrate || 0;
      }
    }

    return NextResponse.json({ formats, bestAudioItag, bestAudioBitrate });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('[formats API error]', message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
