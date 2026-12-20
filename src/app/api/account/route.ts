import bcrypt from 'bcryptjs';
import { Client, CompanyPreset, FileAsset, Invoice, User, WorkEntry } from '@/lib/models';
import { HttpError, ok, parseBody, requireUser, route, throttle } from '@/lib/api';
import { deleteAccountSchema } from '@/lib/schemas';

export const runtime = 'nodejs';

/** Permanently removes the account and everything stored under it. */
export const DELETE = route(async (req: Request) => {
  const userId = await requireUser();
  await throttle(`delete-account:${userId}`, 5, 15 * 60_000);

  const { password } = await parseBody(req, deleteAccountSchema);
  const user = await User.findById(userId);
  if (!user) throw new HttpError(404, 'User not found.');
  if (!(await bcrypt.compare(password, user.passwordHash))) {
    throw new HttpError(400, 'That password is not right.');
  }

  // The user goes last: if anything fails midway the account still exists and
  // the request can simply be repeated.
  await Promise.all([
    WorkEntry.deleteMany({ userId }),
    Invoice.deleteMany({ userId }),
    Client.deleteMany({ userId }),
    CompanyPreset.deleteMany({ userId }),
    FileAsset.deleteMany({ userId }),
  ]);
  await User.deleteOne({ _id: userId });

  return ok({ deleted: true });
});
