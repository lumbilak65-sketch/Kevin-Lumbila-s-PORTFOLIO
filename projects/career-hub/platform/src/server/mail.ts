export const canEmail = () => !!(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
export async function sendEmail(to: string, subject: string, text: string) {
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' }, body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, text }), signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`The email service answered ${r.status}`);
}
