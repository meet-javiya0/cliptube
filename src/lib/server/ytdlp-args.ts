import type { ClipRequest } from '../clip';

const GIF_RESOLUTION = 480;

/** yt-dlp arguments that download only the requested section as `<dir>/clip.<ext>`. */
export function buildClipArgs(clip: ClipRequest, dir: string): string[] {
  const args = [
    '--no-playlist',
    '--newline',
    '--download-sections',
    `*${clip.start}-${clip.end}`,
    '-o',
    `${dir}/clip.%(ext)s`,
  ];

  // HLS streams are preferred because YouTube often answers plain downloads with "403 Forbidden".
  if (clip.format === 'mp3') {
    args.push('--force-keyframes-at-cuts', '-f', 'ba/b', '-S', 'proto:m3u8');
    args.push('--extract-audio', '--audio-format', 'mp3', '--audio-quality', '0');
  } else {
    const resolution = clip.format === 'gif' ? GIF_RESOLUTION : clip.resolution;
    const sort = [
      ...(resolution ? [`res:${resolution}`] : ['res']),
      'proto:m3u8',
      'vcodec:h264',
      'acodec:aac',
    ];
    // Subtitles are timed from the exact start, so they need an exact cut.
    if (clip.precise || clip.subtitle || clip.format === 'gif') {
      args.push('--force-keyframes-at-cuts');
    }
    args.push('-f', clip.format === 'gif' ? 'bv*/b' : 'bv*+ba/b', '-S', sort.join(','));
    args.push('--merge-output-format', 'mp4', '--remux-video', 'mp4');
  }

  args.push('--', `https://www.youtube.com/watch?v=${clip.videoId}`);
  return args;
}

/** Reads the position from an ffmpeg status line, as a percentage of the clip. */
export function parseProgress(line: string, clipSeconds: number): number | null {
  const match = line.match(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const secs = Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
  return Math.min(100, Math.round((secs / clipSeconds) * 100));
}
