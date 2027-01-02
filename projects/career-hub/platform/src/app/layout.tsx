import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/sofia-sans';
import '@fontsource-variable/sofia-sans-semi-condensed';
import './globals.css';

export const metadata: Metadata = { title: { default: 'Career Hub', template: '%s | Career Hub' }, description: 'Finds jobs that fit, tailors your résumé honestly, and keeps every application moving. Built by Kevin Lumbila.' };
export const viewport: Viewport = { themeColor: '#0c1a1f', width: 'device-width', initialScale: 1, viewportFit: 'cover' };
export default async function Root({ children }: { children: React.ReactNode }) {
  // The hosted edition renders per request, so each page carries its own script nonce.
  if (process.env.NEXT_PUBLIC_EDITION !== 'browser') await (await import('next/server')).connection();
  return <html lang="en"><body><a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 btn btn-main">Skip to content</a>{children}</body></html>;
}
