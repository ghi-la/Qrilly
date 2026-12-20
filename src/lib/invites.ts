import { connectDB } from './db';
import { Invite } from './models';
import { hashVerificationToken } from './verification';

/** How long an invitation can be used; scripts/create-invite.mjs uses the same. */
export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/** The one account that can invite people. Without it nobody can. */
export function adminEmail(): string | null {
  return process.env.ADMIN_EMAIL?.trim().toLowerCase() || null;
}

/** Looks up a usable invitation by the raw token from its link. */
export async function findInvite(token: string) {
  await connectDB();
  // The TTL sweep can lag a minute behind, so the date is checked here too.
  return Invite.findOne({
    tokenHash: hashVerificationToken(token),
    expiresAt: { $gt: new Date() },
  }).lean();
}
