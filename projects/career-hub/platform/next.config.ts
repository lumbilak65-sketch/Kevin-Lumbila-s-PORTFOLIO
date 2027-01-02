import type { NextConfig } from 'next';
// PAGES=1 builds the browser edition for GitHub Pages: no server, data stays in the visitor's browser.
const pages = process.env.PAGES === '1';
const config: NextConfig = {
  env: { NEXT_PUBLIC_EDITION: pages ? 'browser' : 'hosted', NEXT_PUBLIC_BASE: pages ? process.env.PAGES_BASE || '' : '' },
  poweredByHeader: false, reactStrictMode: true, turbopack: { root: import.meta.dirname },
  ...(pages
    ? { output: 'export' as const, trailingSlash: true, basePath: process.env.PAGES_BASE || '', images: { unoptimized: true }, pageExtensions: ['tsx'] } // leaves out every server route, the proxy and the sign-in pages
    : { pageExtensions: ['server.tsx', 'tsx', 'ts'], async headers() { return [{ source: '/:path*', headers: [{ key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'X-Frame-Options', value: 'DENY' }, { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }, { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' }, { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }] }]; } }),
};
export default config;
