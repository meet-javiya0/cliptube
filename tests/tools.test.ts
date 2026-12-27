import { describe, expect, it } from 'vitest';
import { parseClipIds, parseClipRequest, type ClipRequest } from '@/lib/clip';
import { joinFilter } from '@/lib/server/join';
import { toVideoInfo } from '@/lib/server/video';
import { buildClipArgs, cropFilter, gifFilter } from '@/lib/server/ytdlp-args';

const base = { videoId: 'aqz-KE-bpKQ', title: 't', start: 0, end: 5 };
const gif: ClipRequest = { ...base, format: 'gif', precise: true };

describe('parseClipRequest options', () => {
  it('keeps the options that fit the format', () => {
    const options = {
      mp3Kbps: 192,
      gif: { width: 320, fps: 20 },
      crop: { shape: '9:16', position: 'left' },
    };
    const parse = (format: string) => parseClipRequest({ ...base, format, ...options });
    expect(parse('mp3')).toEqual({ clip: { ...base, format: 'mp3', precise: true, mp3Kbps: 192 } });
    expect(parse('gif')).toMatchObject({ clip: { gif: options.gif, crop: options.crop } });
    expect(parse('mp4')).toEqual({
      clip: { ...base, format: 'mp4', precise: true, crop: options.crop },
    });
  });

  it.each([
    { mp3Kbps: 191 },
    { mp3Kbps: '192' },
    { gif: { width: 9999, fps: 12 } },
    { gif: null },
    { crop: { shape: '9:16;x', position: 'left' } },
    { crop: { shape: '1:1' } },
  ])('rejects %j', (option) =>
    expect(parseClipRequest({ ...base, format: 'mp4', ...option })).toHaveProperty('error')
  );
});

it('validates clip IDs', () => {
  const id = '4f853ef8-b2b8-43b5-95bf-25c133fc3dad';
  expect(parseClipIds([id, id])).toEqual([id]);
  for (const bad of [[], ['../etc/passwd'], [1], 'x', undefined, Array(101).fill(id)]) {
    expect(parseClipIds(bad)).toBeNull();
  }
});

it('builds quality, GIF and crop options', () => {
  const mp3 = buildClipArgs({ ...gif, format: 'mp3', mp3Kbps: 192 }, '/tmp');
  expect(mp3[mp3.indexOf('--audio-quality') + 1]).toBe('192K');
  expect(gifFilter({ ...gif, gif: { width: 320, fps: 20 } })).toMatch(/^fps=20,scale='min\(320,iw/);
  const crop = { shape: '9:16', position: 'right' } as const;
  expect(gifFilter({ ...gif, crop })).toContain(`${cropFilter(crop)},scale=`);
  expect(cropFilter(crop)).toContain("'iw-ow'");
});

it('downloads enough detail for the chosen GIF width', () => {
  const sort = (width: number, crop?: ClipRequest['crop']) => {
    const args = buildClipArgs({ ...gif, gif: { width, fps: 12 }, crop }, '/tmp');
    return args[args.indexOf('-S') + 1].split(',')[0];
  };
  const crop = { shape: '9:16', position: 'center' } as const;
  expect([sort(320), sort(640), sort(480, crop), sort(640, crop)]).toEqual([
    'res:480',
    'res:720',
    'res:1080',
    'res:1440',
  ]);
});

it('lists chapters inside the video', () => {
  const info = toVideoInfo({
    id: base.videoId,
    duration: 100.5,
    chapters: [
      { title: 'Intro', start_time: 0, end_time: 10 },
      { start_time: 10, end_time: 100.5 },
      { title: 'Empty', start_time: 100.5, end_time: 100.5 },
    ],
  });
  expect(info.chapters).toEqual([
    { title: 'Intro', start: 0, end: 10 },
    { title: 'Chapter 2', start: 10, end: 100 },
  ]);
  expect(toVideoInfo({ id: base.videoId, duration: 5, chapters: null }).chapters).toEqual([]);
});

it('joins clips of different sizes and fills in missing sound', () => {
  const first = { seconds: 2, hasAudio: true, width: 640, height: 360, fps: '30/1' };
  const filter = joinFilter([first, { ...first, seconds: 3, hasAudio: false, width: 202 }], 'mp4');
  expect(filter).toContain('[1:v:0]scale=640:360');
  expect(filter).toContain('anullsrc=r=48000:cl=stereo,atrim=duration=3[a1]');
  expect(filter).toMatch(/\[v0\]\[a0\]\[v1\]\[a1\]concat=n=2:v=1:a=1\[v\]\[a\]$/);
  expect(joinFilter([first, first], 'mp3')).toMatch(/\[a0\]\[a1\]concat=n=2:v=0:a=1\[a\]$/);
});
