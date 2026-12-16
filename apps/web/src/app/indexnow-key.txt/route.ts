import { indexNowKey } from '@/server/indexNow';

// IndexNow key file: Bing and the other IndexNow engines fetch it to confirm that a URL list
// really came from this site (server/indexNow.ts sends keyLocation pointing here).
export function GET() {
  const key = indexNowKey();
  if (!key) return new Response('Not found', { status: 404 });
  return new Response(key, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
