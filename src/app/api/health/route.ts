export const dynamic = 'force-dynamic';

/** Used by the Docker health check. Works without the password. */
export function GET() {
  return new Response('ok');
}
