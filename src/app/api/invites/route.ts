import { HttpError, ok, parseBody, requireAdmin, route, throttle } from '@/lib/api';
import { appUrl } from '@/lib/appUrl';
import { INVITE_TTL_MS } from '@/lib/invites';
import { Invite, User } from '@/lib/models';
import { inviteSchema } from '@/lib/schemas';
import { createVerificationToken } from '@/lib/verification';

export const runtime = 'nodejs';

export const GET = route(async () => {
  await requireAdmin();
  const invites = await Invite.find({ expiresAt: { $gt: new Date() } })
    .select({ email: 1, expiresAt: 1 })
    .sort({ expiresAt: -1 })
    .lean();
  return ok(invites);
});

/**
 * Creates the sign-up link for one address. It is returned once, for the admin
 * to pass on: only the token's hash is stored. Inviting the same address again
 * replaces the earlier link.
 */
export const POST = route(async (req: Request) => {
  const userId = await requireAdmin();
  await throttle(`invite:${userId}`, 30, 60 * 60_000);
  const { email } = await parseBody(req, inviteSchema);
  if (await User.exists({ email })) throw new HttpError(409, 'That address already has an account.');

  const url = appUrl('/register', req);
  const { token, tokenHash } = createVerificationToken();
  const expiresAt = new Date(Date.now() + INVITE_TTL_MS);
  await Invite.updateOne({ email }, { $set: { tokenHash, expiresAt } }, { upsert: true });
  return ok({ email, expiresAt, url: `${url}?token=${token}` }, 201);
});
