import { User } from '@/lib/models';
import { HttpError, ok, parsePartialBody, requireUser, route } from '@/lib/api';
import { adminEmail } from '@/lib/invites';
import { settingsSchema } from '@/lib/schemas';

export const runtime = 'nodejs';

export const GET = route(async () => {
  const userId = await requireUser();
  const user = await User.findById(userId).select('language email').lean();
  if (!user) throw new HttpError(404, 'User not found.');
  // Only decides what Settings shows; the invite routes check for themselves.
  return ok({ language: user.language ?? 'EN', isAdmin: user.email === adminEmail() });
});

export const PATCH = route(async (req: Request) => {
  const userId = await requireUser();
  const input = await parsePartialBody(req, settingsSchema);

  const user = await User.findByIdAndUpdate(userId, { $set: input }, { returnDocument: 'after' })
    .select('language')
    .lean();
  if (!user) throw new HttpError(404, 'User not found.');
  return ok({ language: user.language ?? 'EN' });
});
