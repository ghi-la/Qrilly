import { Resend } from 'resend';

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

const FROM = () => process.env.EMAIL_FROM || 'Qrilly <onboarding@resend.dev>';

/**
 * Account emails only (confirmation and password reset) - invoices are never
 * emailed from here; users download them and send them on their own.
 *
 * They deliberately don't greet the recipient by name: whoever holds an
 * invitation link types that name, and it would reach the inbox as text of
 * their choosing, sent from our domain.
 *
 * Resend's free tier (100 emails/day, no card required) needs a verified
 * sending domain to reach arbitrary recipients; until EMAIL_FROM points at
 * one, `onboarding@resend.dev` only delivers to the account's own inbox. In
 * dev, with no RESEND_API_KEY set at all, the link is logged instead so the
 * flow is still testable end to end.
 */
export const sendVerificationEmail = (to: string, url: string) =>
  sendLink(to, url, {
    subject: 'Confirm your Qrilly account',
    heading: 'Welcome to Qrilly',
    intro: 'Confirm your email address to finish creating your account.',
    button: 'Confirm email',
    footer: "This link expires in 24 hours. If you didn't create a Qrilly account, you can ignore this email.",
  });

export const sendPasswordResetEmail = (to: string, url: string) =>
  sendLink(to, url, {
    subject: 'Reset your Qrilly password',
    heading: 'Reset your password',
    intro: 'Someone asked to reset the password on this Qrilly account. If that was you, choose a new one here:',
    button: 'Choose a new password',
    footer:
      "This link expires in 1 hour. If you didn't ask for this, you can ignore this email - your password stays as it is.",
  });

interface LinkEmail {
  subject: string;
  heading: string;
  intro: string;
  button: string;
  footer: string;
}

async function sendLink(to: string, url: string, text: LinkEmail) {
  if (!resend) {
    // The link signs someone in, so it must never end up in production logs.
    if (process.env.NODE_ENV === 'production') throw new Error('RESEND_API_KEY is not set, so no email was sent.');
    console.warn(`[email] RESEND_API_KEY not set. "${text.subject}" for ${to}:\n${url}`);
    return;
  }

  const { error } = await resend.emails.send({
    from: FROM(),
    to,
    subject: text.subject,
    html: `
      <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
        <h2 style="color: #B0293A;">${text.heading}</h2>
        <p>${text.intro}</p>
        <p>
          <a href="${url}" style="display:inline-block;background:#B0293A;color:#fff;padding:10px 20px;border-radius:8px;text-decoration:none;">
            ${text.button}
          </a>
        </p>
        <p style="color:#666;font-size:13px;">Or paste this link into your browser: ${url}</p>
        <p style="color:#666;font-size:13px;">${text.footer}</p>
      </div>
    `,
  });

  if (error) throw new Error(`Resend refused the email: ${error.name}`);
}
