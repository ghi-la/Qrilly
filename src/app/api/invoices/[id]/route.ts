import { z } from 'zod';
import { Invoice, WorkEntry } from '@/lib/models';
import { HttpError, ok, requireOid, requireUser, route } from '@/lib/api';
import { firstIssue, invoiceSchema } from '@/lib/schemas';
import { INVOICE_GONE, buildInvoiceDoc, encryptInvoice, liveInvoices, loadInvoice } from '@/lib/invoices';

export const runtime = 'nodejs';

type Ctx = { params: Promise<{ id: string }> };

export const GET = route(async (_req: Request, { params }: Ctx) => {
  const userId = await requireUser();
  const id = requireOid((await params).id, 'invoice');
  const [invoice, entryCount] = await Promise.all([
    loadInvoice(userId, id),
    // So deleting it can offer the choice of what happens to the hours.
    WorkEntry.countDocuments({ userId, billed: true, invoiceId: id }),
  ]);
  return ok({ ...invoice, entryCount });
});

/** Corrects an invoice while it is still available. Its expiry does not move. */
export const PATCH = route(async (req: Request, { params }: Ctx) => {
  const userId = await requireUser();
  const id = requireOid((await params).id, 'invoice');

  const existing = await Invoice.findOne({ ...liveInvoices(userId), _id: id }).select({ number: 1 }).lean();
  if (!existing) throw new HttpError(404, INVOICE_GONE);

  const parsed = invoiceSchema.safeParse(await req.json());
  if (!parsed.success) throw new HttpError(400, firstIssue(parsed.error));

  // Keep the number that was already issued unless the form explicitly
  // changed it - re-deriving it here would burn another sequence value.
  const doc = await buildInvoiceDoc(userId, {
    ...parsed.data,
    number: parsed.data.number || String(existing.number),
  });
  const encrypted = await encryptInvoice(userId, doc);
  const updated = await Invoice.updateOne({ ...liveInvoices(userId), _id: id }, { $set: encrypted });
  if (updated.matchedCount === 0) throw new HttpError(404, INVOICE_GONE);

  return ok({ ...doc, _id: String(id) });
});

const deleteSchema = z.object({
  /** What happens to the hours the invoice billed. */
  hours: z.enum(['delete', 'unbill']).default('unbill'),
});

/** Removes an invoice before it expires. There is no undo. */
export const DELETE = route(async (req: Request, { params }: Ctx) => {
  const userId = await requireUser();
  const id = requireOid((await params).id, 'invoice');

  const body = await req.json().catch(() => ({}));
  const parsed = deleteSchema.safeParse(body ?? {});
  if (!parsed.success) throw new HttpError(400, firstIssue(parsed.error));

  if (!(await Invoice.exists({ ...liveInvoices(userId), _id: id }))) throw new HttpError(404, INVOICE_GONE);

  // Hours first: if the second step fails the invoice is still there and the
  // request can simply be repeated.
  const billed = { userId, billed: true, invoiceId: id };
  if (parsed.data.hours === 'unbill') {
    await WorkEntry.updateMany(billed, { $set: { billed: false, invoiceId: null, expiresAt: null } });
  } else {
    await WorkEntry.deleteMany(billed);
  }
  await Invoice.deleteOne({ _id: id, userId });

  return ok({ deleted: true });
});
