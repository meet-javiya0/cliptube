import { execFileSync } from 'child_process';
import { expect, test, type Page } from '@playwright/test';

const clips = (page: Page) => page.getByRole('region', { name: 'Your clips' });
const ready = (page: Page) => clips(page).getByText(/^Ready,/);

/** Returns the codecs and picture size of a media file. */
function inspect(path: string) {
  const args = ['-v', 'error', '-of', 'json', '-show_streams', '-show_format', path];
  const { streams, format } = JSON.parse(execFileSync('ffprobe', args).toString());
  const video = streams.find((s: { codec_type: string }) => s.codec_type === 'video');
  return {
    types: streams.map((s: { codec_type: string }) => s.codec_type),
    size: video && `${video.width}x${video.height}`,
    seconds: Math.round(Number(format.duration)),
  };
}

async function download(page: Page, name: RegExp) {
  const waiting = page.waitForEvent('download');
  await clips(page).getByRole('link', { name }).first().click();
  const file = await waiting;
  return { name: file.suggestedFilename(), path: await file.path() };
}

async function setTime(page: Page, label: 'Start' | 'End', minutes: number, seconds: number) {
  await page.getByLabel(`${label} time minutes`).fill(String(minutes));
  await page.getByLabel(`${label} time seconds`).fill(String(seconds));
}

test.beforeEach(async ({ page }) => {
  await page.route(/^https:/, (route) => route.abort());
  await page.goto('/');
  await page.getByLabel('YouTube URL').fill('youtu.be/aqz-KE-bpKQ?t=5');
  await page.getByRole('button', { name: 'Load Video' }).click();
  await expect(page.getByRole('heading', { name: 'Test video' })).toBeVisible();
  await setTime(page, 'End', 0, 8);
});

test('creates and downloads an MP4 with subtitles', async ({ page }) => {
  await expect(page.getByLabel('Start time seconds')).toHaveValue('05');
  await expect(page.getByLabel('Quality')).toHaveValue('720');
  await page.getByLabel('Subtitles').selectOption('English');
  await page.getByRole('button', { name: 'Create MP4 clip' }).click();
  await expect(ready(page)).toBeVisible();
  const file = await download(page, /^Download$/);
  expect(file.name).toBe('Test-video_5-8.mp4');
  expect(inspect(file.path)).toEqual({
    types: ['video', 'audio', 'subtitle'],
    size: '640x360',
    seconds: 3,
  });
});

test('crops an MP4 and a GIF', async ({ page }) => {
  await page.getByLabel('Shape').selectOption('Vertical (9:16)');
  await page.getByRole('button', { name: 'Create MP4 clip' }).click();
  await expect(ready(page)).toHaveCount(1);
  expect(inspect((await download(page, /^Download$/)).path).size).toBe('202x360');

  await page.getByRole('button', { name: 'GIF' }).click();
  await page.getByLabel('Shape').selectOption('Square (1:1)');
  await page.getByLabel('Width').selectOption('320');
  await page.getByRole('button', { name: 'Create GIF clip' }).click();
  await expect(ready(page)).toHaveCount(2);
  const gif = await download(page, /^Download$/);
  expect(gif.name).toMatch(/\.gif$/);
  expect(inspect(gif.path).size).toBe('320x320');
});

test('joins clips and downloads them as a ZIP', async ({ page }) => {
  await page.getByRole('button', { name: 'Create MP4 clip' }).click();
  await page.getByLabel('Shape').selectOption('Vertical (9:16)');
  await page.getByRole('button', { name: 'Create MP4 clip' }).click();
  await expect(ready(page)).toHaveCount(2);

  await page.getByRole('button', { name: 'Join 2 MP4s' }).click();
  await expect(ready(page)).toHaveCount(3);
  const joined = await download(page, /^Download$/);
  expect(joined.name).toBe('Test-video_joined.mp4');
  expect(inspect(joined.path)).toMatchObject({ types: ['video', 'audio'], seconds: 6 });

  await clips(page).getByRole('checkbox').first().uncheck();
  const zip = await download(page, /Download 2 as ZIP/);
  expect(zip.name).toBe('cliptube-clips.zip');
  const listing = execFileSync('python3', ['-m', 'zipfile', '-t', zip.path]).toString();
  expect(listing).toContain('Done testing');
  const names = execFileSync('python3', ['-m', 'zipfile', '-l', zip.path]).toString();
  expect(names).toMatch(/Test-video_5-8\.mp4[^]*Test-video_5-8-2\.mp4/);
});

test('creates one MP3 per chapter', async ({ page }) => {
  await page.getByLabel('Chapter').selectOption('0:03 Middle');
  await expect(page.getByLabel('End time seconds')).toHaveValue('07');
  await page.getByRole('button', { name: 'MP3' }).click();
  await page.getByLabel('Quality').selectOption('128');
  await page.getByRole('button', { name: 'Create one MP3 for each of the 3 chapters' }).click();
  await expect(ready(page)).toHaveCount(3);
  await expect(clips(page).getByText('2. Middle')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Join 3 MP3s' })).toBeVisible();
});

test('remembers clips after a reload', async ({ page }) => {
  await page.getByRole('button', { name: 'Create MP4 clip' }).click();
  await expect(ready(page)).toBeVisible();
  await setTime(page, 'End', 6, 0);
  await setTime(page, 'Start', 5, 0);
  await page.getByRole('button', { name: 'Create MP4 clip' }).click();
  await page.reload();
  await expect(ready(page)).toHaveCount(1);
  await expect(clips(page).getByText('Stopped because the page was closed.')).toBeVisible();

  const link = await clips(page).getByRole('link', { name: 'Download' }).getAttribute('href');
  expect((await page.request.delete(link!)).status()).toBe(204);
  await page.reload();
  await expect(clips(page).getByText('This clip has expired.')).toBeVisible();
});

test('keeps the clips of two tabs apart', async ({ page, context }) => {
  await page.getByRole('button', { name: 'Create MP4 clip' }).click();
  await expect(ready(page)).toHaveCount(1);
  await setTime(page, 'End', 6, 0);
  await setTime(page, 'Start', 5, 0);
  await page.getByRole('button', { name: 'Create MP4 clip' }).click();
  await expect(clips(page).getByText('Contacting YouTube')).toBeVisible();

  const second = await context.newPage();
  await second.goto('/');
  await expect(ready(second)).toHaveCount(1);
  await expect(clips(second).getByText('Stopped')).toBeHidden();
  await second.getByRole('button', { name: 'Remove clip' }).click();
  await expect(clips(second)).toBeHidden();
  await page.getByRole('button', { name: 'Cancel clip' }).click();
  await second.reload();
  await expect(clips(second)).toBeHidden();
});

test('cancels a running clip', async ({ page }) => {
  await setTime(page, 'End', 6, 0);
  await setTime(page, 'Start', 5, 0);
  await page.getByRole('button', { name: 'Create MP4 clip' }).click();
  await expect(clips(page).getByText('Contacting YouTube')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel clip' }).click();
  await expect(clips(page)).toBeHidden();
});

test('explains problems', async ({ page }) => {
  await setTime(page, 'End', 0, 2);
  await expect(page.getByText('Start time must be before end time.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create MP4 clip' })).toBeDisabled();
  await page.getByLabel('YouTube URL').fill('https://example.com/watch?v=aqz-KE-bpKQ');
  await page.getByRole('button', { name: 'Load Video' }).click();
  await expect(page.getByText("doesn't look like a YouTube video link")).toBeVisible();
  await page.getByLabel('YouTube URL').fill('https://youtu.be/unavailable');
  await page.getByRole('button', { name: 'Load Video' }).click();
  await expect(page.getByText('This video is unavailable.')).toBeVisible();
});
