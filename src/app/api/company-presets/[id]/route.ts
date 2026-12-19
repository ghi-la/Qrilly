import { CompanyPreset, Invoice, WorkEntry } from '@/lib/models';
import { HttpError, ok, requireOid, requireUser, route } from '@/lib/api';
import { companyPresetSchema, firstIssue } from '@/lib/schemas';
import { assertOwnLogo, purgeUnusedLogos } from '@/lib/files';
import { liveInvoices } from '@/lib/invoices';
import { isSwissIban, normalizeIban } from '@/lib/qrbill';

export const runtime = 'nodejs';

type Ctx = { params: Promise<{ id: string }> };

const NOT_FOUND = 'Company preset not found.';

export const PATCH = route(async (req: Request, { params }: Ctx) => {
  const userId = await requireUser();
  const id = requireOid((await params).id, 'company preset');
  const parsed = companyPresetSchema.partial().safeParse(await req.json());
  if (!parsed.success) throw new HttpError(400, firstIssue(parsed.error));

  const data = { ...parsed.data };
  // The default only moves by choosing another one, never by leaving none.
  if (!data.isDefault) delete data.isDefault;
  if (data.iban !== undefined) {
    data.iban = normalizeIban(data.iban);
    if (!isSwissIban(data.iban)) throw new HttpError(400, 'Enter a valid Swiss or Liechtenstein IBAN.');
  }
  if (data.logoFileId !== undefined) await assertOwnLogo(userId, data.logoFileId);

  const preset = await CompanyPreset.findOneAndUpdate({ _id: id, userId }, { $set: data }, { new: true }).lean();
  if (!preset) throw new HttpError(404, NOT_FOUND);
  if (data.isDefault) {
    await CompanyPreset.updateMany({ userId, _id: { $ne: id } }, { $set: { isDefault: false } });
  }
  await purgeUnusedLogos(userId);
  return ok(preset);
});

export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  const userId = await requireUser();
  const id = requireOid((await params).id, 'company preset');

  const preset = await CompanyPreset.findOne({ _id: id, userId }).select({ isDefault: 1 }).lean();
  if (!preset) throw new HttpError(404, NOT_FOUND);
  if ((await CompanyPreset.countDocuments({ userId })) <= 1) {
    throw new HttpError(409, 'You need at least one company preset. Edit this one instead.');
  }

  // Editing an invoice needs the preset it came from.
  if (await Invoice.exists({ ...liveInvoices(userId), presetId: id })) {
    throw new HttpError(
      409,
      'This company preset has invoices that are still available. Delete them or wait until they expire.',
    );
  }
  if (await WorkEntry.exists({ userId, presetId: id, billed: false })) {
    throw new HttpError(409, 'This company preset still has unbilled hours. Bill or delete them first.');
  }

  await CompanyPreset.deleteOne({ _id: id, userId });
  if (preset.isDefault) {
    await CompanyPreset.findOneAndUpdate({ userId }, { $set: { isDefault: true } }, { sort: { createdAt: 1 } });
  }
  await purgeUnusedLogos(userId);
  return ok({ deleted: true });
});
