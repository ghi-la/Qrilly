import type { Metadata, Viewport } from 'next';
import InitColorSchemeScript from '@mui/material/InitColorSchemeScript';
import { headers } from 'next/headers';
import { MODE_STORAGE_KEY } from '@/lib/colorScheme';
import Providers from './providers';
import './globals.css';

export const metadata: Metadata = {
  // No title here: each page names itself (see PageTitle).
  description: 'Generate Swiss QR-bill invoices and download them as PDF.',
  // A private instance: nothing here is meant to be found by strangers.
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'Qrilly' },
  // Follows the text size set in the phone's accessibility settings.
  other: { 'text-scale': 'scale' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  // Matches the app bar in each scheme (see lib/theme.ts).
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FFFFFF' },
    { media: '(prefers-color-scheme: dark)', color: '#171F2C' },
  ],
  colorScheme: 'light dark',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The script nonce (see middleware.ts) is new on every request, so no page can
  // be prerendered: its scripts would carry none and be blocked. Reading the
  // headers is also what opts every page into rendering per request.
  const nonce = (await headers()).get('x-nonce') ?? undefined;

  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        {/* Sets the colour scheme before anything is painted. */}
        <InitColorSchemeScript attribute="data-color-scheme" modeStorageKey={MODE_STORAGE_KEY} nonce={nonce} />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
