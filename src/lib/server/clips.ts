import { randomUUID } from 'crypto';
import { rmSync } from 'fs';
import { mkdtemp, readdir, readFile, rm, stat, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { buildFileName, type ClipEvent, type ClipRequest } from '../clip';
import { json3ToSrt } from '../subtitles';
import { isTransient, UserError } from './errors';
import { Limiter } from './limiter';
import { onShutdown, run } from './process';
import { buildClipArgs, cropFilter, gifFilter, parseProgress } from './ytdlp-args';

function envNumber(name: string, fallback: number): number {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

const ATTEMPTS = 3;
const MAX_TIMER_MS = 2 ** 31 - 1; // Longer timers fire immediately.
const JOB_TIMEOUT_MS = Math.min(envNumber('CLIP_TIMEOUT_MINUTES', 30) * 60_000, MAX_TIMER_MS);
const MAX_STORAGE_BYTES = envNumber('MAX_STORAGE_GB', 10) * 1024 ** 3;
const STORAGE_CHECK_MS = 2000;
const FILE_TTL_MS = Math.min(envNumber('CLIP_TTL_MINUTES', 30) * 60_000, MAX_TIMER_MS);

type StoredClip = {
  path: string;
  dir: string;
  fileName: string;
  size: number;
  /** Downloads and joins that are reading the file. It is only deleted when nobody is. */
  users: number;
};

// Kept on globalThis because Next.js may load this module once per route.
const store = globalThis as typeof globalThis & {
  __clips?: Map<string, StoredClip>;
  __clipDirs?: Set<string>;
  __limiter?: Limiter;
};
const clips = (store.__clips ??= new Map());
if (!store.__clipDirs) {
  const dirs = (store.__clipDirs = new Set());
  onShutdown(() => {
    for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
  });
}
const clipDirs = store.__clipDirs;
export const limiter = (store.__limiter ??= new Limiter(
  Math.ceil(envNumber('MAX_CONCURRENT_CLIPS', 2)),
  20
));

export type Emit = (event: ClipEvent) => void;

async function removeDir(dir: string) {
  await rm(dir, { recursive: true, force: true });
  clipDirs.delete(dir);
}

async function download(clip: ClipRequest, dir: string, signal: AbortSignal, emit: Emit) {
  const seconds = clip.end - clip.start;
  for (let attempt = 1; ; attempt++) {
    emit({ type: 'progress', stage: 'Contacting YouTube', percent: null });
    try {
      let last = -1;
      await run('yt-dlp', buildClipArgs(clip, dir), {
        signal,
        onLine: (line) => {
          const percent = parseProgress(line, seconds);
          if (percent !== null && percent !== last) {
            last = percent;
            emit({ type: 'progress', stage: 'Downloading and cutting', percent });
          } else if (line.startsWith('[ExtractAudio]')) {
            emit({ type: 'progress', stage: 'Converting to MP3', percent: null });
          }
        },
      });
      break;
    } catch (err) {
      if (signal.aborted || attempt >= ATTEMPTS || !isTransient(err)) throw err;
      console.warn(`[clip] attempt ${attempt} failed, retrying`);
      await Promise.all(
        (await readdir(dir)).map((name) => rm(join(dir, name), { force: true, recursive: true }))
      );
    }
  }
  const ext = clip.format === 'mp3' ? 'mp3' : 'mp4';
  return join(dir, `clip.${ext}`);
}

/** Runs ffmpeg and reports its position as progress. */
export async function runFfmpeg(
  args: string[],
  stage: string,
  seconds: number,
  signal: AbortSignal,
  emit: Emit
) {
  emit({ type: 'progress', stage, percent: null });
  await run('ffmpeg', ['-y', ...args], {
    signal,
    onLine: (line) => {
      const percent = parseProgress(line, seconds);
      if (percent) emit({ type: 'progress', stage, percent });
    },
  });
}

async function makeGif(
  input: string,
  dir: string,
  clip: ClipRequest,
  signal: AbortSignal,
  emit: Emit
) {
  const output = join(dir, 'final.gif');
  const args = ['-i', input, '-an', '-vf', gifFilter(clip), '-loop', '0', output];
  await runFfmpeg(args, 'Creating GIF', clip.end - clip.start, signal, emit);
  return output;
}

async function cropVideo(
  input: string,
  dir: string,
  clip: ClipRequest,
  signal: AbortSignal,
  emit: Emit
) {
  if (!clip.crop) return input;
  const output = join(dir, 'cropped.mp4');
  // prettier-ignore
  const args = ['-i', input, '-vf', cropFilter(clip.crop), '-c:v', 'libx264', '-crf', '20',
    '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-c:a', 'copy', output];
  await runFfmpeg(args, 'Cropping', clip.end - clip.start, signal, emit);
  return output;
}

async function addSubtitles(
  input: string,
  dir: string,
  clip: ClipRequest,
  signal: AbortSignal,
  emit: Emit
) {
  if (!clip.subtitle) return input;
  emit({ type: 'progress', stage: 'Adding subtitles', percent: null });
  await run(
    'yt-dlp',
    [
      '--skip-download',
      '--no-playlist',
      clip.subtitle.auto ? '--write-auto-subs' : '--write-subs',
      '--sub-langs',
      `^${clip.subtitle.lang}$`,
      '--sub-format',
      'json3',
      '-o',
      join(dir, 'subs.%(ext)s'),
      '--',
      `https://www.youtube.com/watch?v=${clip.videoId}`,
    ],
    { signal }
  );
  const source = (await readdir(dir)).find((name) => name.endsWith('.json3'));
  if (!source) throw new UserError('The subtitles could not be downloaded.', 502);

  const captions = await readFile(join(dir, source), 'utf8');
  const srt = json3ToSrt(captions, clip.start, clip.end, clip.subtitle.auto);
  if (!srt) return input; // Nobody speaks during this clip.

  const srtPath = join(dir, 'subs.srt');
  const output = join(dir, 'final.mp4');
  await writeFile(srtPath, srt);
  await run(
    'ffmpeg',
    // prettier-ignore
    ['-y', '-i', input, '-i', srtPath, '-map', '0:v', '-map', '0:a?', '-map', '1:0', '-c', 'copy',
      '-c:s', 'mov_text', '-disposition:s:0', 'default', output],
    { signal }
  );
  return output;
}

async function usedStorage(): Promise<number> {
  let total = 0;
  for (const dir of clipDirs) {
    for (const name of await readdir(dir).catch(() => [])) {
      total += await stat(join(dir, name)).then(
        (file) => file.size,
        () => 0
      );
    }
  }
  return total;
}

const storageFull = () =>
  new UserError('The server is out of storage. Remove finished clips and try again.', 507);

type Work = (dir: string, signal: AbortSignal) => Promise<string>;

/** Runs one job in its own folder and stores the resulting file for a limited time. */
export async function runJob(
  fileName: string,
  clientSignal: AbortSignal,
  emit: Emit,
  work: Work
): Promise<void> {
  await limiter.run(
    async () => {
      if ((await usedStorage()) >= MAX_STORAGE_BYTES) throw storageFull();
      const overLimit = new AbortController();
      const signal = AbortSignal.any([
        clientSignal,
        overLimit.signal,
        AbortSignal.timeout(JOB_TIMEOUT_MS),
      ]);
      const dir = await mkdtemp(join(tmpdir(), 'cliptube-'));
      clipDirs.add(dir);
      const storageCheck = setInterval(async () => {
        if ((await usedStorage()) > MAX_STORAGE_BYTES) overLimit.abort(storageFull());
      }, STORAGE_CHECK_MS);
      try {
        const path = await work(dir, signal);
        const { size } = await stat(/* turbopackIgnore: true */ path);
        // Keep only the finished file.
        for (const name of await readdir(dir)) {
          if (join(dir, name) !== path) await rm(join(dir, name), { force: true });
        }

        signal.throwIfAborted();
        const id = randomUUID();
        clips.set(id, { path, dir, fileName, size, users: 0 });
        setTimeout(() => void deleteClip(id), FILE_TTL_MS).unref();
        emit({ type: 'ready', id, fileName, size });
      } catch (err) {
        await removeDir(dir);
        throw err;
      } finally {
        clearInterval(storageCheck);
      }
    },
    clientSignal,
    () => emit({ type: 'queued' })
  );
}

/** Downloads and processes one clip. */
export function createClip(clip: ClipRequest, clientSignal: AbortSignal, emit: Emit) {
  return runJob(buildFileName(clip), clientSignal, emit, async (dir, signal) => {
    const path = await download(clip, dir, signal, emit);
    if (clip.format === 'gif') return makeGif(path, dir, clip, signal, emit);
    if (clip.format === 'mp3') return path;
    const cropped = await cropVideo(path, dir, clip, signal, emit);
    return addSubtitles(cropped, dir, clip, signal, emit);
  });
}

export function getClip(id: string) {
  return clips.get(id);
}

/** Keeps clips on disk until `release` is called. Returns null when one of them is gone. */
export function holdClips(ids: string[]) {
  const files = ids.map((id) => clips.get(id)).filter((clip) => clip !== undefined);
  if (files.length < ids.length) return null;
  files.forEach((clip) => clip.users++);
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    for (const clip of files) {
      clip.users--;
      if (clip.users === 0 && ![...clips.values()].includes(clip)) void removeDir(clip.dir);
    }
  };
  return { files, release };
}

export async function deleteClip(id: string) {
  const clip = clips.get(id);
  if (!clip) return;
  clips.delete(id);
  if (clip.users === 0) await removeDir(clip.dir);
}
