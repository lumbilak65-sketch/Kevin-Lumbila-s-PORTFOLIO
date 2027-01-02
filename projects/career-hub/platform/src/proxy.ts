import { NextResponse, type NextRequest } from 'next/server';
/** A fresh script nonce for every page, so only scripts the app itself sends can run. */
export function proxy(req: NextRequest) {
  const nonce = btoa(crypto.randomUUID()), dev = process.env.NODE_ENV !== 'production';
  const csp = `default-src 'self'; script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; frame-ancestors 'none'; form-action 'self'; base-uri 'none'; object-src 'none'`;
  const headers = new Headers(req.headers); headers.set('x-nonce', nonce); headers.set('content-security-policy', csp);
  const res = NextResponse.next({ request: { headers } }); res.headers.set('content-security-policy', csp);
  return res;
}
export const config = { matcher: [{ source: '/((?!api|_next/static|_next/image|favicon|icon).*)' }] };
