// npm run admin:grant -- you@example.com
import 'dotenv/config';
import { db } from '../src/server/db.ts';
const email = process.argv[2]?.toLowerCase();
const r = email ? await db.user.updateMany({ where: { email }, data: { role: 'admin' } }) : null;
console.log(r?.count ? `${email} is now an admin.` : 'No account has that email. Sign up first, then run this again.');
process.exit(r?.count ? 0 : 1);
