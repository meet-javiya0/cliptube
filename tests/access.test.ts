import { describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { hasPassword, isAllowedHost, isCrossSite } from '@/lib/server/access';
import { proxy } from '@/proxy';

const basic = (text: string) => `Basic ${Buffer.from(text).toString('base64')}`;

describe('isAllowedHost', () => {
  it.each(['localhost:3000', '127.0.0.1:3000', '192.168.1.5', '[::1]:3000', 'app.localhost'])(
    'accepts %s',
    (host) => expect(isAllowedHost(host)).toBe(true)
  );
  it.each(['evil.example', 'localhost.evil.example', '127.0.0.1.evil.example:3000', '', null])(
    'rejects %s',
    (host) => expect(isAllowedHost(host)).toBe(false)
  );
  it('accepts configured names', () => {
    expect(isAllowedHost('clips.home:3000', 'nas.home, Clips.home')).toBe(true);
    expect(isAllowedHost('other.home', 'nas.home,clips.home')).toBe(false);
    expect(isAllowedHost('other.home', '*')).toBe(true);
  });
});

it('recognises requests from other sites', () => {
  const check = (init: Record<string, string>) => isCrossSite(new Headers(init));
  expect(check({ 'sec-fetch-site': 'cross-site' })).toBe(true);
  expect(check({ 'sec-fetch-site': 'same-site' })).toBe(true);
  expect(check({ 'sec-fetch-site': 'same-origin' })).toBe(false);
  expect(check({ 'sec-fetch-site': 'none' })).toBe(false);
  expect(check({ origin: 'https://evil.example', host: 'localhost' })).toBe(true);
  expect(check({ origin: 'null', host: 'localhost' })).toBe(true);
  expect(check({ origin: 'http://localhost', host: 'localhost' })).toBe(false);
  expect(check({})).toBe(false);
});

it('checks the password', () => {
  expect(hasPassword(basic('me:se:cret'), 'se:cret')).toBe(true);
  expect(hasPassword(basic('me:wrong'), 'se:cret')).toBe(false);
  expect(hasPassword(basic('me:'), 'se:cret')).toBe(false);
  expect(hasPassword('Bearer x', 'x')).toBe(false);
  expect(hasPassword(null, 'x')).toBe(false);
});

describe('proxy', () => {
  const status = (path: string, headers: Record<string, string> = {}) =>
    proxy(
      new NextRequest(`http://localhost${path}`, { headers: { host: 'localhost', ...headers } })
    ).status;

  it('blocks other sites from the API but allows links to the page', () => {
    const headers = { 'sec-fetch-site': 'cross-site' };
    expect(status('/api/video', headers)).toBe(403);
    expect(status('/video-clipper', headers)).toBe(200);
    expect(status('/video-clipper', { host: 'evil.example' })).toBe(403);
  });

  it('asks for the password everywhere except the health check', () => {
    process.env.CLIPTUBE_PASSWORD = 'test-only';
    try {
      expect(status('/video-clipper')).toBe(401);
      expect(status('/api/clips/x')).toBe(401);
      expect(status('/api/health')).toBe(200);
      expect(status('/api/video', { authorization: basic('a:test-only') })).toBe(200);
    } finally {
      delete process.env.CLIPTUBE_PASSWORD;
    }
  });
});
