import { NextRequest, NextResponse } from 'next/server';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const videoId = searchParams.get('videoId');

  if (!videoId) {
    return NextResponse.json({ error: 'Missing videoId parameter' }, { status: 400 });
  }

  try {
    const url = `https://www.youtube.com/watch?v=${videoId}`;
    const { stdout } = await execFileAsync('yt-dlp', [
      '-j',
      '--skip-download',
      url
    ]);

    const info = JSON.parse(stdout);
    
    // Normalize response to match what the frontend expects
    const response = {
      items: [{
        id: info.id,
        snippet: {
          title: info.title,
          channelTitle: info.uploader,
          publishedAt: info.upload_date,
          thumbnails: {
            high: { url: info.thumbnail }
          }
        },
        contentDetails: {
          duration: `PT${info.duration}S`
        },
        statistics: {
          viewCount: info.view_count?.toString() || '0'
        }
      }]
    };

    return NextResponse.json(response);
  } catch (err: any) {
    console.error('[youtube-meta error]', err.message);
    return NextResponse.json({ error: 'Failed to fetch video metadata via yt-dlp' }, { status: 500 });
  }
}
