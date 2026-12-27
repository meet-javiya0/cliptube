import { join } from 'path';
import { safeName } from '../clip';
import { holdClips, runFfmpeg, runJob, type Emit } from './clips';
import { UserError } from './errors';
import { run } from './process';

export type Probe = {
  seconds: number;
  hasAudio: boolean;
  width: number;
  height: number;
  fps: string;
};

async function probe(path: string, signal: AbortSignal): Promise<Probe> {
  // prettier-ignore
  const args = ['-v', 'error', '-of', 'json', '-show_entries',
    'format=duration:stream=codec_type,width,height,r_frame_rate', path];
  const { streams, format } = JSON.parse(await run('ffprobe', args, { signal })) as {
    streams: { codec_type: string; width?: number; height?: number; r_frame_rate?: string }[];
    format: { duration: string };
  };
  const video = streams.find((stream) => stream.codec_type === 'video');
  return {
    seconds: Number(format.duration),
    hasAudio: streams.some((stream) => stream.codec_type === 'audio'),
    width: video?.width ?? 0,
    height: video?.height ?? 0,
    fps: video?.r_frame_rate ?? '30',
  };
}

/** Joins clips of any size; all of them are fitted into the frame of the first one. */
export function joinFilter(clips: Probe[], format: 'mp4' | 'mp3'): string {
  const { width, height, fps } = clips[0];
  const parts: string[] = [];
  clips.forEach((clip, i) => {
    if (format === 'mp4') {
      parts.push(
        `[${i}:v:0]scale=${width}:${height}:force_original_aspect_ratio=decrease,` +
          `pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=${fps},format=yuv420p[v${i}]`
      );
    }
    const source = clip.hasAudio
      ? `[${i}:a:0]aresample=48000,aformat=channel_layouts=stereo,apad`
      : 'anullsrc=r=48000:cl=stereo';
    // Equal lengths keep picture and sound in sync across the joins.
    parts.push(`${source},atrim=duration=${clip.seconds}[a${i}]`);
  });
  const inputs = clips.map((_, i) => (format === 'mp4' ? `[v${i}][a${i}]` : `[a${i}]`)).join('');
  const outputs = format === 'mp4' ? 'v=1:a=1[v][a]' : 'v=0:a=1[a]';
  return `${parts.join(';')};${inputs}concat=n=${clips.length}:${outputs}`;
}

export async function joinClips(
  ids: string[],
  title: string,
  clientSignal: AbortSignal,
  emit: Emit
) {
  const held = holdClips(ids);
  if (!held) throw new UserError('One of the clips has expired. Create it again.', 404);
  try {
    const { files } = held;
    const format = files[0].fileName.endsWith('.mp3') ? 'mp3' : 'mp4';
    if (!files.every((file) => file.fileName.endsWith(`.${format}`))) {
      throw new UserError('Only clips of the same type, MP4 or MP3, can be joined.', 400);
    }
    await runJob(`${safeName(title)}_joined.${format}`, clientSignal, emit, (dir, signal) =>
      writeJoined(
        files.map((file) => file.path),
        format,
        dir,
        signal,
        emit
      )
    );
  } finally {
    held.release();
  }
}

async function writeJoined(
  paths: string[],
  format: 'mp4' | 'mp3',
  dir: string,
  signal: AbortSignal,
  emit: Emit
) {
  const probes = await Promise.all(paths.map((path) => probe(path, signal)));
  const output = join(dir, `joined.${format}`);
  // prettier-ignore
  const codecs = format === 'mp4'
    ? ['-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-crf', '20', '-preset', 'veryfast',
        '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart']
    : ['-map', '[a]', '-c:a', 'libmp3lame', '-q:a', '0'];
  const inputs = paths.flatMap((path) => ['-i', path]);
  const args = [...inputs, '-filter_complex', joinFilter(probes, format), ...codecs, output];
  const seconds = probes.reduce((total, clip) => total + clip.seconds, 0);
  await runFfmpeg(args, 'Joining clips', seconds, signal, emit);
  return output;
}
