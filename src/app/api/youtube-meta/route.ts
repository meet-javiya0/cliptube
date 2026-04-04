import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const videoId = searchParams.get('videoId');

  if (!videoId) {
    return NextResponse.json({ error: 'Missing videoId parameter' }, { status: 400 });
  }

  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: 'YouTube API key not configured on server' }, { status: 500 });
  }

  const dataUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics&id=${videoId}&key=${apiKey}`;
  const dataRes = await fetch(dataUrl);

  if (!dataRes.ok) {
    const errData = await dataRes.json().catch(() => ({}));
    const msg = errData?.error?.message || 'YouTube Data API request failed.';
    return NextResponse.json({ error: msg }, { status: dataRes.status });
  }

  const data = await dataRes.json();
  return NextResponse.json(data);
}
