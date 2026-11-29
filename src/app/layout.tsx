import './globals.css';
import './fun.css';
import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  title: 'Literal Trash Book Club',
  description: 'A very serious website for unserious reading opinions.',
};

export const viewport: Viewport = { themeColor: '#eef5ff', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://covers.openlibrary.org" crossOrigin="" />
        <link rel="dns-prefetch" href="https://covers.openlibrary.org" />
        {process.env.NEXT_PUBLIC_SUPABASE_URL && <link rel="preconnect" href={process.env.NEXT_PUBLIC_SUPABASE_URL} crossOrigin="" />}
      </head>
      <body>{children}</body>
    </html>
  );
}
