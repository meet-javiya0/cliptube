import { describe, expect, it } from 'vitest';
import {
  buildFileName,
  contentDisposition,
  estimateBytes,
  parseClipRequest,
  validateRange,
} from '@/lib/clip';
import { formatClock, formatUploadDate, formatViews } from '@/lib/format';
import { json3ToSrt } from '@/lib/subtitles';
import { parseTimestamp, parseYouTubeUrl } from '@/lib/youtube';

const ID = 'aqz-KE-bpKQ';

describe('parseYouTubeUrl', () => {
  it.each([
    [`https://www.youtube.com/watch?v=${ID}`, 0],
    [`youtube.com/watch?v=${ID}&t=90`, 90],
    [`https://youtu.be/${ID}?t=1m5s`, 65],
    [`https://m.youtube.com/watch?v=${ID}`, 0],
    [`https://www.youtube.com/shorts/${ID}`, 0],
    [`https://www.youtube.com/live/${ID}?si=x`, 0],
    [`https://www.youtube.com/embed/${ID}?start=12`, 12],
  ])('accepts %s', (url, startSeconds) => {
    expect(parseYouTubeUrl(url)).toEqual({ videoId: ID, startSeconds });
  });

  it.each([
    `https://youtube.com.evil.test/watch?v=${ID}`,
    'https://www.youtube.com/watch?v=short',
    'https://www.youtube.com/',
    'https://vimeo.com/123',
    'not a url',
    '',
  ])('rejects %s', (url) => expect(parseYouTubeUrl(url)).toBeNull());
});

it('parses timestamps', () => {
  expect(parseTimestamp('1h2m3s')).toBe(3723);
  expect(parseTimestamp('90s')).toBe(90);
  expect(parseTimestamp('abc')).toBe(0);
});

describe('parseClipRequest', () => {
  const valid = { videoId: ID, format: 'mp4', start: 1, end: 5, title: 'x' };

  it('accepts a valid request and cuts precisely by default', () => {
    expect(parseClipRequest(valid)).toMatchObject({ clip: { ...valid, precise: true } });
  });

  it.each([
    null,
    'text',
    { ...valid, videoId: '--exec=ls' },
    { ...valid, format: 'exe' },
    { ...valid, start: 'abc' },
    { ...valid, start: NaN },
    { ...valid, start: -1 },
    { ...valid, start: 5, end: 5 },
    { ...valid, end: 4000 },
    { ...valid, format: 'gif', end: 60 },
    { ...valid, resolution: '720,foo' },
    { ...valid, subtitle: { lang: 'en,all' } },
    { ...valid, subtitle: null },
  ])('rejects %j', (body) => expect(parseClipRequest(body)).toHaveProperty('error'));
});

it('checks the range against the video duration', () => {
  expect(validateRange(0, 10, 'mp4', 10)).toBe('');
  expect(validateRange(0, 11, 'mp4', 10)).toMatch(/past the end/);
});

it('builds readable, safe file names', () => {
  const clip = { start: 1, end: 2, format: 'mp3' } as const;
  expect(buildFileName({ ...clip, title: 'A/B: "C"\r\n' })).toBe('A-B-C_1-2.mp3');
  expect(buildFileName({ ...clip, title: 'ગુજરાતી ગીત' })).toBe('ગુજરાતી-ગીત_1-2.mp3');
  expect(buildFileName({ ...clip, title: '🎵' })).toBe('clip_1-2.mp3');
  const styled = buildFileName({ ...clip, title: `a${'𝗛'.repeat(80)}` });
  expect(() => contentDisposition(styled)).not.toThrow();
  expect(contentDisposition('é b.mp3')).toBe(
    `attachment; filename="_ b.mp3"; filename*=UTF-8''%C3%A9%20b.mp3`
  );
});

it('formats values', () => {
  expect(formatClock(65)).toBe('1:05');
  expect(formatClock(3725)).toBe('1:02:05');
  expect(formatUploadDate('20141110')).toBe('Nov 10, 2014');
  expect(formatUploadDate(null)).toBe('Unknown date');
  expect(formatViews(23_724_626)).toBe('23.7M views');
  expect(formatViews(null)).toBe('Views hidden');
});

it('estimates sizes from kilobits per second', () => {
  expect(estimateBytes(60, 'mp4', 1500)).toBe(12_210_000);
  expect(estimateBytes(60, 'gif')).toBeNull();
});

it('converts captions to a clip-relative SRT', () => {
  const source = JSON.stringify({
    events: [
      { tStartMs: 0, dDurationMs: 90_000 },
      { tStartMs: 8000, dDurationMs: 4000, segs: [{ utf8: 'Hello' }, { utf8: ' there' }] },
      { tStartMs: 11_000, dDurationMs: 60_000, segs: [{ utf8: 'World' }] },
      { tStartMs: 11_500, segs: [{ utf8: '\n' }] },
      { tStartMs: 30_000, dDurationMs: 1000, segs: [{ utf8: 'Too late' }] },
    ],
  });
  expect(json3ToSrt(source, 10, 20, false)).toContain('00:00:00,000 --> 00:00:02,000\nHello');
  expect(json3ToSrt(source, 10, 20, true)).toBe(
    '1\n00:00:00,000 --> 00:00:01,000\nHello there\n\n2\n00:00:01,000 --> 00:00:10,000\nWorld\n'
  );
});
