import { CompanyPreset } from '@/lib/models';
import { HttpError, ok, requireUser, route } from '@/lib/api';
import { MAX_COMPANY_PRESETS } from '@/lib/companyPresets';
import { companyPresetSchema, firstIssue } from '@/lib/schemas';
import { assertOwnLogo, purgeUnusedLogos } from '@/lib/files';
import { isSwissIban, normalizeIban } from '@/lib/qrbill';

export const runtime = 'nodejs';

const LIMIT_REACHED = `You can have up to ${MAX_COMPANY_PRESETS} company presets.`;

export const GET = route(async () => {
  const userId = await requireUser();
  const presets = await CompanyPreset.find({ userId }).sort({ isDefault: -1, name: 1 }).lean();
  return ok(presets);
});

export const POST = route(async (req: Request) => {
  const userId = await requireUser();
  const parsed = companyPresetSchema.safeParse(await req.json());
  if (!parsed.success) throw new HttpError(400, firstIssue(parsed.error));

  const data = parsed.data;
  const iban = normalizeIban(data.iban);
  if (!isSwissIban(iban)) throw new HttpError(400, 'Enter a valid Swiss or Liechtenstein IBAN.');

  await assertOwnLogo(userId, data.logoFileId);

  const count = await CompanyPreset.countDocuments({ userId });
  if (count >= MAX_COMPANY_PRESETS) throw new HttpError(409, LIMIT_REACHED);

  const isDefault = data.isDefault || count === 0;
  const preset = await CompanyPreset.create({ ...data, isDefault, iban, userId });
  // Counted again so two requests at the same moment can't both slip past the
  // check above.
  if ((await CompanyPreset.countDocuments({ userId })) > MAX_COMPANY_PRESETS) {
    await CompanyPreset.deleteOne({ _id: preset._id, userId });
    throw new HttpError(409, LIMIT_REACHED);
  }

  // Exactly one preset is the default, so setting a new one clears the rest.
  if (isDefault) {
    await CompanyPreset.updateMany({ userId, _id: { $ne: preset._id } }, { $set: { isDefault: false } });
  }
  await purgeUnusedLogos(userId);
  return ok(preset, 201);
});
