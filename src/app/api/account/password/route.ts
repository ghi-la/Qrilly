import bcrypt from 'bcryptjs';
import { User } from '@/lib/models';
import { HttpError, ok, parseBody, requireUser, route, throttle } from '@/lib/api';
import { changePasswordSchema } from '@/lib/schemas';
import { passwordProblem } from '@/lib/validation';

export const runtime = 'nodejs';

export const PATCH = route(async (req: Request) => {
  const userId = await requireUser();
  await throttle(`password:${userId}`, 10, 15 * 60_000);

  const { currentPassword, newPassword } = await parseBody(req, changePasswordSchema);
  const problem = passwordProblem(newPassword);
  if (problem) throw new HttpError(400, problem);

  const user = await User.findById(userId);
  if (!user) throw new HttpError(404, 'User not found.');
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new HttpError(400, 'Your current password is not right.');
  }

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  // A reset link requested before the change must not undo it.
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpires = undefined;
  await user.save();
  return ok({ changed: true });
});
