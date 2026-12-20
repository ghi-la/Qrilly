/** @type {import('next').NextConfig} */

// Pages get their policy from src/middleware.ts, which adds a nonce per request.
// API responses are data and files, so nothing in them may run at all.
const apiCsp = ["default-src 'self'", "script-src 'none'", "object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'"].join('; ');

const nextConfig = {
  poweredByHeader: false,

  // These pull in native/dynamic file access (fonts, TLS) that the bundler
  // must not try to inline.
  serverExternalPackages: ['mongoose', 'bcryptjs', 'pdfkit', 'swissqrbill'],

  // pdfkit resolves its built-in AFM font metrics from disk at runtime, and
  // Vercel's tracer can't see those reads. Without this, PDF routes throw
  // "ENOENT .../data/Helvetica.afm" in production only.
  outputFileTracingIncludes: {
    '/api/invoices/**': ['./node_modules/pdfkit/js/data/**/*'],
  },

  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          // Other sites can neither keep a handle on our window nor embed our responses.
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
          { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
        ],
      },
      { source: '/api/:path*', headers: [{ key: 'Content-Security-Policy', value: apiCsp }] },
    ];
  },
};

export default nextConfig;
