import Link from 'next/link';
export default function NotFound() { return <main id="main" className="grid min-h-dvh content-center justify-items-start gap-4 px-6 lg:px-24"><h1>This stop doesn’t exist</h1><p className="text-dim">The page may have moved, or the address has a typo.</p><Link href="/" className="btn btn-main">Go to the start</Link></main>; }
