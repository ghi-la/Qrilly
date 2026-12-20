import { CONFIRMED, ensureFirstPreset } from '@/lib/accounts';
import { HttpError, ok, parseBody, route, throttle } from '@/lib/api';
import { User } from '@/lib/models';
import { clientIp } from '@/lib/rateLimit';
import { verifyEmailSchema } from '@/lib/schemas';
import { hashVerificationToken } from '@/lib/verification';

export const runtime = 'nodejs';

export const POST = route(async (req: Request) => {
  await throttle(`verify:${clientIp(req)}`, 20, 60 * 60_000);
  const { token } = await parseBody(req, verifyEmailSchema);

  // Only the hash is stored, so the raw token from the link is hashed to look
  // the account up - a database leak doesn't hand out working links. Finding
  // and consuming it is one step, so a link can't be used twice.
  const emailVerificationTokenHash = hashVerificationToken(token);
  const user = await User.findOneAndUpdate(
    { emailVerificationTokenHash, emailVerificationExpires: { $gt: new Date() } },
    CONFIRMED,
  ).select({ name: 1, email: 1 });

  if (!user) {
    throw new HttpError(
      400,
      (await User.exists({ emailVerificationTokenHash }))
        ? 'That confirmation link has expired. Request a new one.'
        : 'That confirmation link is invalid or has already been used.',
    );
  }

  await ensureFirstPreset(user);
  return ok({ verified: true });
});
