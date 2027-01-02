// npm run db:seed adds a sample account to a development database. Everything in it is made up and marked "Sample".
import 'dotenv/config';
import { config } from 'dotenv';
config({ path: '.env.local' });
if (process.env.NODE_ENV === 'production' || process.env.VERCEL) { console.error('The sample account is for development only.'); process.exit(1); }
const { auth } = await import('../src/server/auth.ts'), { db } = await import('../src/server/db.ts'), { userStore } = await import('../src/server/store.ts'), { sampleData } = await import('../src/client/sample.ts');
const { randomBytes } = await import('node:crypto');
const email = 'sample@example.com', password = randomBytes(12).toString('base64url');
await db.user.deleteMany({ where: { email } });
const { user } = await auth().api.signUpEmail({ body: { name: 'Jordan Sample', email, password } });
const store = userStore({ id: user.id, email }), d = sampleData();
await store.saveSettings(d.settings);
const fresh = <T extends { id: string }>(r: T): T => ({ ...r, id: crypto.randomUUID() });
for (const k of ['resumes', 'applications', 'searches', 'runs', 'notices'] as const) for (const r of d[k]) await store.put(k, fresh(r) as never);
console.log(`Sample account ready.\n  Email: ${email}\n  Password: ${password}`);
await db.$disconnect();
