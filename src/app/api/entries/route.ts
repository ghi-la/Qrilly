import { WorkEntry } from '@/lib/models';
import { assertRoom, ok, parseBody, requireOids, requireUser, route } from '@/lib/api';
import { purgeExpired } from '@/lib/invoices';
import { resolveWorkEntryFields } from '@/lib/entries';
import { workEntrySchema } from '@/lib/schemas';
import { WORK_ENTRY_ENCRYPTED_PATHS, decryptDoc, encryptDoc, getUserDek } from '@/lib/serverCrypto';

export const runtime = 'nodejs';

const MAX_ENTRIES = 5000;

export const GET = route(async (req: Request) => {
  const userId = await requireUser();
  const url = new URL(req.url);
  const idsParam = url.searchParams.get('ids');

  const query: Record<string, unknown> = { userId };
  if (idsParam) {
    const ids = idsParam.split(',').map((id) => id.trim()).filter(Boolean);
    query._id = { $in: requireOids(ids, 'entry') };
  }

  // Billed hours go when their invoice does.
  await purgeExpired(userId);

  const docs = await WorkEntry.find(query).sort({ entryDate: -1, createdAt: -1 }).lean();
  const dek = await getUserDek(userId);
  const entries = await Promise.all(
    docs.map((doc) => decryptDoc(dek, doc as unknown as Record<string, unknown>, WORK_ENTRY_ENCRYPTED_PATHS)),
  );
  return ok(entries);
});

export const POST = route(async (req: Request) => {
  const userId = await requireUser();
  const input = await parseBody(req, workEntrySchema);
  await assertRoom(WorkEntry, userId, MAX_ENTRIES, 'logged hours');

  const fields = await resolveWorkEntryFields(userId, input);
  const dek = await getUserDek(userId);
  const encrypted = await encryptDoc(dek, fields, WORK_ENTRY_ENCRYPTED_PATHS);
  const entry = await WorkEntry.create({ ...encrypted, userId, billed: false, invoiceId: null });
  return ok({ ...fields, _id: String(entry._id), billed: false, invoiceId: null }, 201);
});
