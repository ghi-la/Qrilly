import { HttpError, ok, requireAdmin, requireOid, route } from '@/lib/api';
import { Invite } from '@/lib/models';

export const runtime = 'nodejs';

type Ctx = { params: Promise<{ id: string }> };

/** Withdraws an invitation: its link stops working at once. */
export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  await requireAdmin();
  const id = requireOid((await params).id, 'invitation');
  const { deletedCount } = await Invite.deleteOne({ _id: id });
  if (deletedCount === 0) throw new HttpError(404, 'That invitation no longer exists.');
  return ok({ deleted: true });
});
