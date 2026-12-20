/**
 * The origin used in emailed links. Never taken from the request in
 * production: the Host header is the caller's to choose, so a link built from
 * it would let someone request a reset for a stranger and have the working
 * token delivered to a domain of their own.
 */
export function appUrl(path: string, req: Request): string {
  return new URL(path, configuredOrigin() ?? devOrigin(req)).toString();
}

function configuredOrigin(): string | null {
  if (process.env.APP_URL) return process.env.APP_URL;
  // Set by Vercel itself, not by the caller.
  const host =
    process.env.VERCEL_ENV === 'production'
      ? process.env.VERCEL_PROJECT_PRODUCTION_URL
      : process.env.VERCEL_URL;
  return host ? `https://${host}` : null;
}

function devOrigin(req: Request): string {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('APP_URL is not set, so account emails cannot link back to the app.');
  }
  return req.url;
}
