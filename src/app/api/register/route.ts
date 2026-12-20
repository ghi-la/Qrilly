import bcrypt from 'bcryptjs';
import { after } from 'next/server';
import { HttpError, ok, parseBody, route, throttle } from '@/lib/api';
import { appUrl } from '@/lib/appUrl';
import { sendVerificationEmail } from '@/lib/email';
import { findInvite } from '@/lib/invites';
import { Invite, User } from '@/lib/models';
import { clientIp } from '@/lib/rateLimit';
import { registerSchema } from '@/lib/schemas';
import { generateDekWrappedForNewUser } from '@/lib/serverCrypto';
import { passwordProblem } from '@/lib/validation';
import {
  createVerificationToken,
  UNVERIFIED_ACCOUNT_TTL_MS,
  VERIFICATION_TOKEN_TTL_MS,
} from '@/lib/verification';

export const runtime = 'nodejs';

const NOT_INVITED = 'This invitation is invalid, expired or already used. Ask for a new one.';

export const POST = route(async (req: Request) => {
  await throttle(`register:${clientIp(req)}`, 10, 60 * 60_000);
  const { token: inviteToken, name, password } = await parseBody(req, registerSchema);

  const invite = await findInvite(inviteToken);
  if (!invite) throw new HttpError(403, NOT_INVITED);
  const problem = passwordProblem(password);
  if (problem) throw new HttpError(400, problem);

  // The address comes from the invitation, never from the request.
  const { email } = invite;
  const verifyUrl = appUrl('/verify-email', req);
  const { token, tokenHash } = createVerificationToken();
  const now = Date.now();
  try {
    await User.create({
      name: name || email.split('@')[0],
      email,
      passwordHash: await bcrypt.hash(password, 10),
      ...(await generateDekWrappedForNewUser()),
      emailVerified: false,
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpires: new Date(now + VERIFICATION_TOKEN_TTL_MS),
      emailVerificationSentAt: new Date(now),
      unverifiedUntil: new Date(now + UNVERIFIED_ACCOUNT_TTL_MS),
    });
  } catch (err) {
    // The link was used twice at once; the unique index on email let one through.
    if ((err as { code?: number }).code === 11000) throw new HttpError(403, NOT_INVITED);
    throw err;
  }
  await Invite.deleteOne({ _id: invite._id });

  // The link may have been passed on, so the inbox still has to be confirmed.
  // The account exists whether or not this email goes out; the sign-in page
  // offers to send it again.
  after(() =>
    sendVerificationEmail(email, `${verifyUrl}?token=${token}`).catch((err) =>
      console.error('[register] Verification email failed to send:', err),
    ),
  );
  return ok({ requiresVerification: true }, 201);
});
