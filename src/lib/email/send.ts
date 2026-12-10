import 'server-only';

export type Email = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

export function emailEnabled() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

/**
 * Sends emails through Resend's batch API (up to 100 per request).
 * Without RESEND_API_KEY / EMAIL_FROM nothing is sent: each email is printed to the
 * server console instead, so local development works without an account.
 */
export async function sendEmails(emails: Email[]): Promise<{ sent: number; error?: string }> {
  if (emails.length === 0) {
    return { sent: 0 };
  }

  if (!emailEnabled()) {
    for (const email of emails) {
      console.info(`[email:dry-run] to=${email.to} subject="${email.subject}"\n${email.text}\n`);
    }
    return { sent: emails.length };
  }

  let sent = 0;
  for (let index = 0; index < emails.length; index += 100) {
    const chunk = emails.slice(index, index + 100);
    const response = await fetch('https://api.resend.com/emails/batch', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(
        chunk.map((email) => ({
          from: process.env.EMAIL_FROM,
          to: [email.to],
          subject: email.subject,
          html: email.html,
          text: email.text,
          ...(process.env.EMAIL_REPLY_TO ? { reply_to: process.env.EMAIL_REPLY_TO } : {}),
        })),
      ),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      console.error('[email] Resend error', response.status, body);
      return { sent, error: `Email service responded ${response.status}.` };
    }

    sent += chunk.length;
  }

  return { sent };
}
