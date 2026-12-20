import type { Types } from 'mongoose';
import { sendPasswordResetEmail } from './email';
import { CompanyPreset, User } from './models';
import { rateLimit } from './rateLimit';
import {
  createVerificationToken,
  PASSWORD_RESET_COOLDOWN_MS,
  PASSWORD_RESET_TTL_MS,
} from './verification';

/** What every way of confirming an address writes, whichever link was followed. */
export const CONFIRMED = {
  $set: { emailVerified: true },
  $unset: { emailVerificationTokenHash: 1, emailVerificationExpires: 1, unverifiedUntil: 1 },
} as const;

/**
 * The one company preset every account starts with; more are added in Settings.
 * Created on confirmation rather than at sign-up, so an account that is never
 * confirmed leaves nothing behind when it is deleted.
 */
export async function ensureFirstPreset(user: { _id: Types.ObjectId; name?: string; email: string }) {
  if (await CompanyPreset.exists({ userId: user._id })) return;
  await CompanyPreset.create({
    userId: user._id,
    name: 'My company',
    isDefault: true,
    creditor: { name: user.name, email: user.email, address: { country: 'CH' } },
    iban: 'CH0000000000000000000',
    invoicePrefix: `${new Date().getFullYear()}-`,
  });
}

/**
 * Emails a password reset link if the address has an account. Callers run this
 * after responding: whether it did anything, and how long it took, must not be
 * visible to whoever asked.
 */
export async function emailResetLink(email: string, resetUrl: string) {
  if (!(await rateLimit(`reset-email:${email}`, 5, 60 * 60_000))) return;

  const { token, tokenHash } = createVerificationToken();
  const now = Date.now();
  const user = await User.findOneAndUpdate(
    {
      email,
      $or: [
        { passwordResetSentAt: null },
        { passwordResetSentAt: { $lte: new Date(now - PASSWORD_RESET_COOLDOWN_MS) } },
      ],
    },
    {
      $set: {
        passwordResetTokenHash: tokenHash,
        passwordResetExpires: new Date(now + PASSWORD_RESET_TTL_MS),
        passwordResetSentAt: new Date(now),
      },
    },
  ).select({ _id: 1 });
  if (user) await sendPasswordResetEmail(email, `${resetUrl}?token=${token}`);
}
