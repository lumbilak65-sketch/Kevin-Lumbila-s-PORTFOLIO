import { AuthForm } from '@/ui/auth-form';
export default async function Page() {
  const { socialProviders, signupOpen } = await import('@/server/auth'), { canEmail } = await import('@/server/mail');
  return <AuthForm mode="forgot" social={Object.keys(socialProviders())} email={canEmail()} open={signupOpen()} />;
}
