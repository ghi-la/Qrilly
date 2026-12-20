import { after } from 'next/server';
import { ok, parseBody, route, throttle } from '@/lib/api';
import { appUrl } from '@/lib/appUrl';
import { sendVerificationEmail } from '@/lib/email';
import { User } from '@/lib/models';
import { clientIp, rateLimit } from '@/lib/rateLimit';
import { emailOnlySchema } from '@/lib/schemas';
import {
  createVerificationToken,
  VERIFICATION_RESEND_COOLDOWN_MS,
  VERIFICATION_TOKEN_TTL_MS,
} from '@/lib/verification';

export const runtime = 'nodejs';

export const POST = route(async (req: Request) => {
  await throttle(`resend:${clientIp(req)}`, 5, 60 * 60_000);
  const { email } = await parseBody(req, emailOnlySchema);

  // Whether an address has an account here is not something an unauthenticated
  // caller gets to find out, so the work happens after the one fixed answer.
  const verifyUrl = appUrl('/verify-email', req);
  after(() =>
    resend(email, verifyUrl).catch((err) => console.error('[resend-verification] Failed to send:', err)),
  );
  return ok({ sent: true });
});

async function resend(email: string, verifyUrl: string) {
  if (!(await rateLimit(`verify-email:${email}`, 5, 60 * 60_000))) return;

  const { token, tokenHash } = createVerificationToken();
  const now = Date.now();
  const user = await User.findOneAndUpdate(
    {
      email,
      emailVerified: false,
      $or: [
        { emailVerificationSentAt: null },
        { emailVerificationSentAt: { $lte: new Date(now - VERIFICATION_RESEND_COOLDOWN_MS) } },
      ],
    },
    {
      $set: {
        emailVerificationTokenHash: tokenHash,
        emailVerificationExpires: new Date(now + VERIFICATION_TOKEN_TTL_MS),
        emailVerificationSentAt: new Date(now),
      },
    },
  ).select({ _id: 1 });
  if (user) await sendVerificationEmail(email, `${verifyUrl}?token=${token}`);
}
