import type { ClipRequest, Crop } from '../clip';

export const DEFAULT_GIF = { width: 480, fps: 12 };

/** The short side to download so that a GIF really gets the chosen width. */
function gifResolution(clip: ClipRequest): number {
  const { width } = clip.gif ?? DEFAULT_GIF;
  // A 9:16 crop of a wide video is much narrower than the video is high.
  const needed = clip.crop?.shape === '9:16' ? (width * 16) / 9 : width;
  return [480, 720, 1080].find((resolution) => resolution >= needed) ?? 1440;
}

/** ffmpeg filter that cuts out the largest area of the chosen shape. */
export function cropFilter({ shape, position }: Crop): string {
  const [w, h] = shape.split(':');
  const x = { left: '0', center: '(iw-ow)/2', right: 'iw-ow' }[position];
  const even = (size: string) => `trunc(${size}/2)*2`;
  return `crop='${even(`min(iw,ih*${w}/${h})`)}':'${even(`min(ih,iw*${h}/${w})`)}':'${x}':'(ih-oh)/2'`;
}

export function gifFilter(clip: ClipRequest): string {
  const { width, fps } = clip.gif ?? DEFAULT_GIF;
  const steps = [
    `fps=${fps}`,
    ...(clip.crop ? [cropFilter(clip.crop)] : []),
    `scale='min(${width},iw)':-2:flags=lanczos`,
  ];
  return `${steps.join(',')},split[a][b];[a]palettegen[p];[b][p]paletteuse`;
}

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
    args.push(
      '--extract-audio',
      '--audio-format',
      'mp3',
      '--audio-quality',
      clip.mp3Kbps ? `${clip.mp3Kbps}K` : '0'
    );
  } else {
    const resolution = clip.format === 'gif' ? gifResolution(clip) : clip.resolution;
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
