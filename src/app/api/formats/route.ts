import { NextRequest, NextResponse } from 'next/server';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export type VideoFormat = {
  itag: number;
  qualityLabel: string;
  mimeType: string;
  width: number;
  height: number;
  hasAudio: boolean;
  type: 'muxed' | 'video';
  bitrate: number;
};

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const videoId = searchParams.get('videoId');

  if (!videoId) {
    return NextResponse.json({ error: 'Missing videoId parameter' }, { status: 400 });
  }

  try {
    const url = `https://www.youtube.com/watch?v=${videoId}`;
    const { stdout } = await execFileAsync('yt-dlp', ['-j', '--skip-download', url]);
    const info = JSON.parse(stdout);

    const formats: VideoFormat[] = [];
    const seenQualities = new Set<string>();

    if (info.formats) {
      for (const f of info.formats) {
        // We only care about mp4/m4a for this app
        if (!f.vcodec || f.vcodec === 'none' || !f.resolution || f.ext !== 'mp4') continue;
        
        const qualityLabel = f.resolution;
        if (seenQualities.has(qualityLabel)) continue;
        seenQualities.add(qualityLabel);

        formats.push({
          itag: parseInt(f.format_id) || 0,
          qualityLabel: qualityLabel,
          mimeType: f.ext === 'mp4' ? 'video/mp4' : f.ext,
          width: f.width || 0,
          height: f.height || 0,
          hasAudio: f.acodec && f.acodec !== 'none',
          type: (f.acodec && f.acodec !== 'none') ? 'muxed' : 'video',
          bitrate: f.tbr || 0,
        });
      }
    }

    // Sort by height descending
    formats.sort((a, b) => b.height - a.height);

    return NextResponse.json({ formats, bestAudioItag: 140, bestAudioBitrate: 128000 });
  } catch (err: any) {
    console.error('[formats API error]', err.message);
    return NextResponse.json({ error: 'Failed to fetch formats via yt-dlp' }, { status: 500 });
  }
}
