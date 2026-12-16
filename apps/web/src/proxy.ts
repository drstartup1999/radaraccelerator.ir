import { NextResponse, type NextRequest } from 'next/server';

const PRIVATE = ['/workspace', '/coach', '/mentor', '/council', '/admin'];

/**
 * Fast redirect for visitors without a session cookie. This is convenience only:
 * real access control happens in the API's capability engine on every request.
 */
export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const isPrivate = PRIVATE.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  if (isPrivate && !req.cookies.has('radar_session')) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ['/workspace/:path*', '/coach/:path*', '/mentor/:path*', '/council/:path*', '/admin/:path*'] };
