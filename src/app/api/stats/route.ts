import { Invoice, WorkEntry } from '@/lib/models';
import { ok, requireUser, route } from '@/lib/api';
import { liveInvoices } from '@/lib/invoices';

export const runtime = 'nodejs';

/** Dashboard figures: what can still be downloaded, and what is waiting to be billed. */
export const GET = route(async () => {
  const userId = await requireUser();

  // No currency on the unbilled side (a preset's currency isn't snapshotted
  // onto the entry), so it stays a plain count rather than a money total that
  // could silently mix currencies.
  const [invoiceCount, [unbilled]] = await Promise.all([
    Invoice.countDocuments(liveInvoices(userId)),
    WorkEntry.aggregate([
      { $match: { userId, billed: false } },
      { $group: { _id: null, count: { $sum: 1 }, clients: { $addToSet: '$clientId' } } },
    ]),
  ]);

  return ok({
    invoiceCount,
    unbilledEntries: {
      count: unbilled?.count ?? 0,
      clientCount: unbilled?.clients?.length ?? 0,
    },
  });
});
