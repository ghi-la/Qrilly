import type { Metadata, Viewport } from 'next';
import { connection } from 'next/server';
import Providers from './providers';
import './globals.css';

export const metadata: Metadata = {
  title: 'Qrilly - Swiss QR-bill invoices',
  description: 'Generate Swiss QR-bill invoices and download them as PDF.',
  // A private instance: nothing here is meant to be found by strangers.
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'Qrilly' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#B0293A',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The script nonce (see middleware.ts) is new on every request, so no page can
  // be prerendered: its scripts would carry none and be blocked.
  await connection();

  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
