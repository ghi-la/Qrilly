import type { Types } from 'mongoose';
import { HttpError } from './api';
import { Client, CompanyPreset, FileAsset, Invoice, WorkEntry, type InvoiceDoc } from './models';
import {
  INVOICE_ENCRYPTED_PATHS,
  decryptDoc,
  encryptDoc,
  getUserDek,
} from './serverCrypto';
import { deriveReference, hasZipAndCity, isSwissIban, normalizeIban } from './qrbill';
import { INVOICE_TTL_DAYS } from './expiry';
import { computeTotals } from './totals';
import { renderInvoicePdf } from './pdf';
import type { z } from 'zod';
import { MAX_AMOUNT, type invoiceSchema } from './schemas';

type InvoiceInput = z.infer<typeof invoiceSchema>;

export const INVOICE_GONE = `Invoice not found. Invoices are only available for ${INVOICE_TTL_DAYS} days.`;

// Server-side messages stay English for now - see the i18n plan's "out of
// scope" section on server-side error translation.
const REFERENCE_ERROR_MESSAGES: Record<ReturnType<typeof deriveReference>['errorCode'] & string, string> = {
  qrIbanRequired: 'A QRR reference requires a QR-IBAN (institution id 30000-31999).',
  qrrOnQrIban: 'QR-IBAN accounts must use a QRR reference.',
  referenceKeyRequired: 'Enter a reference key for the SCOR reference.',
};

/**
 * Turns a validated payload plus the referenced company preset into the
 * document that gets stored. Creditor details are copied rather than
 * referenced, so editing the preset never changes an invoice already generated.
 */
export async function buildInvoiceDoc(userId: Types.ObjectId, input: InvoiceInput) {
  const preset = await CompanyPreset.findOne({ _id: input.presetId, userId }).lean();
  if (!preset) throw new HttpError(404, 'That company preset no longer exists.');

  const iban = normalizeIban(preset.iban);
  if (!isSwissIban(iban)) {
    throw new HttpError(400, 'This company preset has no valid Swiss or Liechtenstein IBAN yet. Add your real IBAN under Settings.');
  }

  if (!hasZipAndCity(preset.creditor?.address)) {
    throw new HttpError(400, 'This company preset has no ZIP or city yet, and the QR-bill requires both. Add them under Settings.');
  }

  if (input.dueDate < input.issueDate) {
    throw new HttpError(400, 'The due date cannot be before the invoice date.');
  }

  // A client deleted since is simply no longer linked; the invoice carries its
  // own copy of the details. Anyone else's id is dropped the same way.
  const client = input.clientId ? await Client.exists({ _id: input.clientId, userId }) : null;

  const referenceType = input.referenceType ?? preset.referenceType;
  const allocated = input.number?.trim() ? null : await nextInvoiceNumber(userId, preset._id);

  try {
    const number = input.number?.trim() || allocated!.number;

    // QRR references are numeric, so the invoice number's digits are the natural
    // seed when the user hasn't supplied their own key.
    const seed = input.referenceKey?.trim() || number.replace(/\D/g, '') || String(Date.now());
    const { reference, errorCode } = deriveReference(referenceType, iban, seed);
    if (errorCode) throw new HttpError(400, REFERENCE_ERROR_MESSAGES[errorCode]);

    const totals = computeTotals(input.groups, {
      vatIncluded: input.vatIncluded,
      discountPercent: input.discountPercent,
      roundTo5Cents: input.roundTo5Cents,
    });
    if (totals.total > MAX_AMOUNT) {
      throw new HttpError(400, 'The total is more than a QR-bill can carry.');
    }

    return {
      userId,
      presetId: preset._id,
      clientId: client?._id ?? null,
      number,
      issueDate: input.issueDate,
      dueDate: input.dueDate,
      creditor: preset.creditor,
      debtor: input.debtor,
      iban,
      vatNumber: preset.vatNumber ?? '',
      logoFileId: preset.logoFileId ?? null,
      footerNote: preset.footerNote ?? '',
      referenceType,
      reference,
      currency: input.currency ?? preset.currency,
      qrLanguage: input.qrLanguage ?? preset.qrLanguage,
      groups: input.groups,
      vatIncluded: input.vatIncluded,
      discountPercent: input.discountPercent,
      roundTo5Cents: input.roundTo5Cents,
      message: input.message,
      notes: input.notes,
      totals: { net: totals.net, vatTotal: totals.vatTotal, total: totals.total },
    };
  } catch (err) {
    // Hand the number back so a rejected request doesn't leave a gap.
    if (allocated) await releaseInvoiceNumber(userId, preset._id, allocated.seq);
    throw err;
  }
}

/**
 * Reserves the next number on the company preset. `findOneAndUpdate` with `$inc` is
 * atomic, so two invoices created at the same moment can't claim the same one.
 */
async function nextInvoiceNumber(userId: Types.ObjectId, presetId: unknown) {
  const preset = await CompanyPreset.findOneAndUpdate(
    { _id: presetId, userId },
    { $inc: { nextNumber: 1 } },
    { returnDocument: 'before' },
  ).lean();
  if (!preset) throw new HttpError(404, 'That company preset no longer exists.');
  const seq = preset.nextNumber ?? 1;
  return { seq, number: `${preset.invoicePrefix ?? ''}${String(seq).padStart(4, '0')}` };
}

/**
 * Undoes `nextInvoiceNumber`, but only if nobody has taken a later number in
 * the meantime - otherwise the gap stays rather than risking a duplicate.
 */
export async function releaseInvoiceNumber(userId: Types.ObjectId, presetId: unknown, seq: number) {
  await CompanyPreset.updateOne({ _id: presetId, userId, nextNumber: seq + 1 }, { $inc: { nextNumber: -1 } });
}

export async function encryptInvoice(userId: Types.ObjectId, doc: Record<string, unknown>) {
  const dek = await getUserDek(userId);
  return encryptDoc(dek, doc, INVOICE_ENCRYPTED_PATHS);
}

export async function decryptInvoices(userId: Types.ObjectId, docs: Record<string, unknown>[]) {
  if (docs.length === 0) return [];
  const dek = await getUserDek(userId);
  return Promise.all(docs.map((doc) => decryptDoc(dek, doc, INVOICE_ENCRYPTED_PATHS)));
}

/**
 * The filter every invoice read goes through. MongoDB's TTL sweep can lag a
 * minute or more behind, so an expired invoice is hidden here, not just there.
 */
export const liveInvoices = (userId: Types.ObjectId) => ({ userId, expiresAt: { $gt: new Date() } });

/** Loads one invoice, decrypted, or throws. Ownership is part of the query. */
export async function loadInvoice(
  userId: Types.ObjectId,
  invoiceId: Types.ObjectId,
): Promise<InvoiceDoc> {
  const doc = await Invoice.findOne({ ...liveInvoices(userId), _id: invoiceId }).lean();
  if (!doc) throw new HttpError(404, INVOICE_GONE);
  const [decrypted] = await decryptInvoices(userId, [doc as unknown as Record<string, unknown>]);
  return decrypted as unknown as InvoiceDoc;
}

/**
 * Removes whatever has expired without waiting for MongoDB's TTL sweep, so an
 * expired invoice can't keep its number taken in the meantime.
 */
export async function purgeExpired(userId: Types.ObjectId) {
  const expired = { userId, expiresAt: { $ne: null, $lte: new Date() } };
  await Promise.all([WorkEntry.deleteMany(expired), Invoice.deleteMany(expired)]);
}

/** Renders the PDF from the stored record. The file itself is never stored. */
export async function renderInvoice(userId: Types.ObjectId, invoiceId: Types.ObjectId) {
  const invoice = await loadInvoice(userId, invoiceId);

  let logo: { mime: string; data: string } | null = null;
  if (invoice.logoFileId) {
    const file = await FileAsset.findOne({ _id: invoice.logoFileId, userId })
      .select({ mime: 1, data: 1 })
      .lean();
    if (file) logo = { mime: file.mime, data: file.data };
  }

  const pdf = await renderInvoicePdf(invoice, logo);
  return { pdf, invoice };
}
