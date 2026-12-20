import bcrypt from 'bcryptjs';
import { CONFIRMED, ensureFirstPreset } from '@/lib/accounts';
import { HttpError, ok, parseBody, route, throttle } from '@/lib/api';
import { User } from '@/lib/models';
import { clientIp } from '@/lib/rateLimit';
import { resetPasswordSchema } from '@/lib/schemas';
import { passwordProblem } from '@/lib/validation';
import { hashVerificationToken } from '@/lib/verification';

export const runtime = 'nodejs';

export const POST = route(async (req: Request) => {
  await throttle(`reset:${clientIp(req)}`, 10, 60 * 60_000);
  const { token, password } = await parseBody(req, resetPasswordSchema);
  const problem = passwordProblem(password);
  if (problem) throw new HttpError(400, problem);

  // Finding and consuming the token is one step, so a link can't be used twice.
  // Following one that reached this inbox also proves the address is theirs.
  const user = await User.findOneAndUpdate(
    { passwordResetTokenHash: hashVerificationToken(token), passwordResetExpires: { $gt: new Date() } },
    {
      $set: { ...CONFIRMED.$set, passwordHash: await bcrypt.hash(password, 10) },
      $unset: { ...CONFIRMED.$unset, passwordResetTokenHash: 1, passwordResetExpires: 1 },
      $inc: { tokenVersion: 1 },
    },
  ).select({ name: 1, email: 1 });
  if (!user) throw new HttpError(400, 'That reset link is invalid or has expired. Request a new one.');

  await ensureFirstPreset(user);
  return ok({ reset: true });
});
