import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { admin } from 'better-auth/plugins';
import { db } from './db.ts';
import { canEmail, sendEmail } from './mail.ts';

const env = process.env;
const vercel = env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined;
export const baseURL = env.BETTER_AUTH_URL || vercel || 'http://localhost:3000';
export const signupOpen = () => env.ALLOW_SIGNUP !== 'false';
export const socialProviders = () => ({
  ...(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? { google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET, disableSignUp: !signupOpen() } } : {}),
  ...(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET ? { github: { clientId: env.GITHUB_CLIENT_ID, clientSecret: env.GITHUB_CLIENT_SECRET, disableSignUp: !signupOpen() } } : {}),
});

function create() {
  if (env.NODE_ENV === 'production' && (env.BETTER_AUTH_SECRET || '').length < 32) throw new Error('BETTER_AUTH_SECRET must be at least 32 characters. See docs/DEPLOY.md.');
  return betterAuth({
    appName: 'Career Hub', baseURL, secret: env.BETTER_AUTH_SECRET, database: prismaAdapter(db, { provider: 'postgresql' }),
    emailAndPassword: {
      enabled: true, minPasswordLength: 10, maxPasswordLength: 128, disableSignUp: !signupOpen(), requireEmailVerification: canEmail(), revokeSessionsOnPasswordReset: true,
      ...(canEmail() ? { sendResetPassword: async ({ user, url }: { user: { email: string }; url: string }) => sendEmail(user.email, 'Reset your Career Hub password', `Open this link to choose a new password:\n${url}\n\nIt works for one hour. If you didn't ask for this, ignore this email.`) } : {}),
    },
    ...(canEmail() ? { emailVerification: { sendOnSignUp: true, autoSignInAfterVerification: true, sendVerificationEmail: async ({ user, url }: { user: { email: string }; url: string }) => sendEmail(user.email, 'Confirm your email for Career Hub', `Open this link to finish setting up your account:\n${url}`) } } : {}),
    socialProviders: socialProviders(),
    user: { deleteUser: { enabled: true } },
    session: { expiresIn: 60 * 60 * 24 * 14, updateAge: 60 * 60 * 24 },
    rateLimit: { enabled: env.AUTH_RATE_LIMIT !== 'off', storage: 'database', window: 60, max: 60, customRules: { '/sign-in/email': { window: 300, max: 10 }, '/sign-up/email': { window: 3600, max: 10 } } },
    plugins: [admin(), nextCookies()],
  });
}
let made: ReturnType<typeof create> | undefined;
export const auth = () => (made ??= create());
