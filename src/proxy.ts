import { NextRequest, NextResponse } from 'next/server';
import { hasPassword, isAllowedHost, isCrossSite } from '@/lib/server/access';

/** Runs before every request. */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const { headers } = request;

  if (!isAllowedHost(headers.get('host'), process.env.ALLOWED_HOSTS)) {
    return NextResponse.json(
      { error: 'This host name is not allowed. Add it to ALLOWED_HOSTS; see the README.' },
      { status: 403 }
    );
  }
  if (pathname.startsWith('/api/') && isCrossSite(headers)) {
    return NextResponse.json({ error: 'Requests from other sites are blocked.' }, { status: 403 });
  }

  const password = process.env.CLIPTUBE_PASSWORD;
  if (
    password &&
    pathname !== '/api/health' &&
    !hasPassword(headers.get('authorization'), password)
  ) {
    return new NextResponse('Password required.', {
      status: 401,
      headers: { 'WWW-Authenticate': 'Basic realm="ClipTube", charset="UTF-8"' },
    });
  }
  return NextResponse.next();
}
