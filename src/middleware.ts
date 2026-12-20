import NextAuth from 'next-auth';
import { NextResponse } from 'next/server';
import { authConfig } from '@/lib/auth.config';

// The middleware runs on the Edge runtime, so it uses the database-free config.
const { auth } = NextAuth(authConfig);

const PUBLIC_PAGES = new Set([
  // Handles its own auth check and redirect.
  '/',
  '/login',
  '/register',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
  '/privacy',
  '/terms',
]);

export default auth((req) => {
  const { pathname } = req.nextUrl;

  // Every API route checks the session itself and answers with a 401. They
  // still pass through here so that using the app keeps the session alive.
  if (pathname.startsWith('/api/')) return NextResponse.next();

  if (!req.auth?.user && !PUBLIC_PAGES.has(pathname)) {
    return NextResponse.redirect(new URL('/login', req.nextUrl));
  }

  // Next.js reads the nonce from the request's policy and puts it on its own
  // inline scripts; any other inline script is refused by the browser.
  const nonce = btoa(crypto.randomUUID());
  const policy = contentSecurityPolicy(nonce);
  const headers = new Headers(req.headers);
  headers.set('x-nonce', nonce);
  headers.set('Content-Security-Policy', policy);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set('Content-Security-Policy', policy);
  return res;
});

function contentSecurityPolicy(nonce: string) {
  const isDev = process.env.NODE_ENV === 'development';
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'${isDev ? " 'unsafe-eval'" : ''}`,
    // Required by Emotion (MUI's style engine).
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ].join('; ');
}

export const config = {
  // The account endpoints are public and static files carry no session.
  matcher: [
    '/((?!api/auth|api/register|api/verify-email|api/resend-verification|api/forgot-password|api/reset-password|_next/static|_next/image|favicon.ico|manifest.webmanifest|icon.png|apple-icon.png|logo.png).*)',
  ],
};
