import { createHash, timingSafeEqual } from 'crypto';
import { isIP } from 'net';

/**
 * Accepts localhost, IP addresses and the names in ALLOWED_HOSTS. Any other name could be a
 * website that points its own domain at this computer ("DNS rebinding") to control ClipTube.
 */
export function isAllowedHost(host: string | null, allowedHosts = ''): boolean {
  if (!host) return false;
  const name = host
    .toLowerCase()
    .replace(/:\d+$/, '')
    .replace(/^\[(.*)\]$/, '$1');
  if (name === 'localhost' || name.endsWith('.localhost') || isIP(name)) return true;
  const allowed = allowedHosts.split(',').map((entry) => entry.trim().toLowerCase());
  return allowed.includes(name) || allowed.includes('*');
}

/** True when a browser says that another website made this request. */
export function isCrossSite(headers: Headers): boolean {
  const site = headers.get('sec-fetch-site');
  if (site) return site !== 'same-origin' && site !== 'none';
  const origin = headers.get('origin');
  if (!origin) return false;
  try {
    return new URL(origin).host !== headers.get('host');
  } catch {
    return true;
  }
}

/** Checks an HTTP Basic "Authorization" header. Any user name is accepted. */
export function hasPassword(authorization: string | null, password: string): boolean {
  const encoded = authorization?.match(/^Basic (.+)$/i)?.[1];
  if (!encoded) return false;
  const decoded = Buffer.from(encoded, 'base64').toString('utf8');
  const given = decoded.slice(decoded.indexOf(':') + 1);
  // Hashing makes both sides the same length, which timingSafeEqual needs.
  const hash = (text: string) => createHash('sha256').update(text).digest();
  return timingSafeEqual(hash(given), hash(password));
}
