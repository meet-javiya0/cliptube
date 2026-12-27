import { describe, expect, it, vi } from 'vitest';
import type { ClipRequest } from '@/lib/clip';
import { isTransient, toUserError } from '@/lib/server/errors';
import { Limiter } from '@/lib/server/limiter';
import { CommandError, run } from '@/lib/server/process';
import { toVideoInfo } from '@/lib/server/video';
import { buildClipArgs, parseProgress } from '@/lib/server/ytdlp-args';

const clip: ClipRequest = {
  videoId: 'aqz-KE-bpKQ',
  title: '',
  start: 10,
  end: 13,
  format: 'mp4',
  resolution: 720,
  precise: true,
};

describe('buildClipArgs', () => {
  it('uses the chosen resolution', () => {
    const args = buildClipArgs(clip, '/tmp/x');
    expect(args).toContain('*10-13');
    expect(args[args.indexOf('-S') + 1]).toMatch(/^res:720,/);
    expect(args).toContain('--force-keyframes-at-cuts');
    expect(args.at(-2)).toBe('--');
  });

  it('skips re-encoding for fast cuts, unless subtitles need exact timing', () => {
    const fast = { ...clip, precise: false };
    const subtitle = { lang: 'en', auto: false };
    expect(buildClipArgs(fast, '/tmp')).not.toContain('--force-keyframes-at-cuts');
    expect(buildClipArgs({ ...fast, subtitle }, '/tmp')).toContain('--force-keyframes-at-cuts');
  });
});

it('reads progress from ffmpeg output', () => {
  expect(parseProgress('size= 1KiB time=00:00:01.50 bitrate=1', 3)).toBe(50);
  expect(parseProgress('time=00:01:00.00', 3)).toBe(100);
  expect(parseProgress('time=N/A', 3)).toBeNull();
});

describe('toVideoInfo', () => {
  const base = { id: 'aqz-KE-bpKQ', duration: 100.7 };

  it('lists each resolution once and keeps useful subtitles', () => {
    const info = toVideoInfo({
      ...base,
      formats: [
        { vcodec: 'avc1', width: 1080, height: 1920, tbr: 3000 },
        { vcodec: 'vp9', width: 1080, height: 1920, tbr: 2000 },
        { vcodec: 'avc1', width: 1280, height: 720, tbr: 1000 },
        { vcodec: 'none', width: 48, height: 27 },
      ],
      subtitles: { en: [{ name: 'English' }], live_chat: [{}] },
      automatic_captions: { 'en-orig': [{ name: 'English (Original)' }], fr: [{ name: 'French' }] },
    });
    expect(info.durationSeconds).toBe(100);
    expect(info.qualities).toEqual([
      { resolution: 1080, kbps: 3000 },
      { resolution: 720, kbps: 1000 },
    ]);
    expect(info.subtitles).toEqual([
      { lang: 'en', name: 'English', auto: false },
      { lang: 'en-orig', name: 'English (auto-generated)', auto: true },
    ]);
  });

  it('rejects live videos', () => {
    expect(() => toVideoInfo({ ...base, live_status: 'is_live' })).toThrow(/Live/);
  });
});

it('hides command output from users', () => {
  const error = new CommandError('yt-dlp exited with code 1', 'secret /home/me HTTP error 403');
  expect(isTransient(new CommandError('', 'returned 403 Forbidden'))).toBe(true);
  expect(toUserError(error, 'x').message).not.toMatch(/secret|home/);
  expect(toUserError(new Error('/etc/x'), 'Fallback').message).toBe('Fallback');
  expect(toUserError(new CommandError('yt-dlp not found', ''), 'x').message).toMatch(/README/);
});

describe('Limiter', () => {
  it('limits concurrency, queues and rejects when full', async () => {
    const limiter = new Limiter(1, 1);
    const { signal } = new AbortController();
    let finish = () => {};
    const first = limiter.run(() => new Promise<void>((r) => (finish = r)), signal);
    const queued = vi.fn();
    const second = limiter.run(async () => 'second', signal, queued);
    expect(queued).toHaveBeenCalled();
    await expect(limiter.run(async () => 0, signal)).rejects.toThrow(/busy/);
    finish();
    await first;
    expect(await second).toBe('second');
    expect(await limiter.run(async () => 'third', signal)).toBe('third');
  });

  it('drops a queued task when it is cancelled', async () => {
    const limiter = new Limiter(1, 1);
    let finish = () => {};
    const first = limiter.run(
      () => new Promise<void>((r) => (finish = r)),
      new AbortController().signal
    );
    const cancel = new AbortController();
    const task = vi.fn();
    const second = limiter.run(task, cancel.signal);
    cancel.abort();
    await expect(second).rejects.toThrow();
    expect(limiter.isFull).toBe(false);
    finish();
    await first;
    expect(task).not.toHaveBeenCalled();
  });
});

describe('run', () => {
  it('reports a missing command', async () => {
    await expect(run('cliptube-no-such-command', [])).rejects.toThrow(/not found/);
  });

  it.skipIf(process.platform === 'win32')('stops child processes when aborted', async () => {
    const cancel = new AbortController();
    let pid = 0;
    const job = run('sh', ['-c', 'sleep 30 & echo $!; wait'], {
      signal: cancel.signal,
      onLine: (line) => {
        pid = Number(line);
        cancel.abort();
      },
    });
    await expect(job).rejects.toThrow();
    await vi.waitFor(() => expect(() => process.kill(pid, 0)).toThrow());
  });
});
