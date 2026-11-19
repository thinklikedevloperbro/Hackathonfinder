import { NextResponse, type NextRequest } from 'next/server';

/**
 * Admin response headers only. Hackathon detail pages are public: the old
 * anonymous five-page limit redirected real visitors to /login mid-browse,
 * which looked like the listing itself had failed to open.
 */
export async function middleware(req: NextRequest) {
  const isAdmin = req.nextUrl.pathname.startsWith('/admin') || req.nextUrl.pathname.startsWith('/api/admin');
  if (!isAdmin) return NextResponse.next();
  const headers = new Headers(req.headers);
  // Always overwritten here, so a visitor can't supply their own.
  headers.set('x-hf-admin-path', `${req.nextUrl.pathname}${req.nextUrl.search}`.slice(0, 500));
  const res = NextResponse.next({ request: { headers } });
  res.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.headers.set('Cache-Control', 'no-store, max-age=0');
  return res;
}

export const config = {
  matcher: ['/admin', '/admin/:path*', '/api/admin', '/api/admin/:path*'],
};
