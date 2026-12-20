import { z } from 'zod';
import { hasZipAndCity } from './qrbill';

/**
 * One schema per payload, used by the API routes. Anything the client sends is
 * parsed through these before it reaches mongoose, so unknown keys are dropped
 * rather than written (no `userId` smuggled in from the browser, for example).
 */

const trimmed = (max: number) => z.string().trim().max(max);
const objectId = (message: string) => z.string().regex(/^[0-9a-f]{24}$/i, message);
const email = () => z.string().trim().max(254).email();

/** The highest amount a QR-bill can carry. */
export const MAX_AMOUNT = 999_999_999.99;
const amount = () => z.number().min(-MAX_AMOUNT).max(MAX_AMOUNT);
const MAX_QUANTITY = 1_000_000;

// Every address in this app is Swiss, so these mirror the live keystroke
// filtering in the forms (see lib/client.ts) rather than a generic i18n rule.
export const addressSchema = z.object({
  street: trimmed(70).default(''),
  buildingNumber: trimmed(16).regex(/^[0-9a-zA-Z\-/\s]*$/, 'Enter a valid house number.').default(''),
  zip: trimmed(4).regex(/^\d{0,4}$/, 'ZIP must be 4 digits.').default(''),
  city: trimmed(35).regex(/^\D*$/, 'City must not contain numbers.').default(''),
  country: trimmed(2).default('CH'),
});

export const partySchema = z.object({
  name: trimmed(70),
  email: z.union([email(), z.literal('')]).default(''),
  address: addressSchema,
});

export const presetLineGroupSchema = z.object({
  name: trimmed(60).min(1, 'Give the group a name.'),
  unit: trimmed(20).default(''),
  unitPrice: amount().default(0),
  vatRate: z.number().min(0).max(100).default(0),
});

export const companyPresetSchema = z.object({
  name: trimmed(80).min(1, 'Give the company preset a name.'),
  isDefault: z.boolean().default(false),
  // Unlike a client's, the creditor's address is mandatory on the QR slip.
  creditor: partySchema.refine((party) => hasZipAndCity(party.address), {
    message: 'Enter your ZIP and city - the QR-bill requires them.',
    path: ['address'],
  }),
  iban: trimmed(40).min(1, 'An IBAN is required.'),
  vatNumber: trimmed(40).default(''),
  phone: trimmed(40).default(''),
  website: trimmed(120).default(''),
  logoFileId: objectId('That logo no longer exists. Upload it again.').nullable().default(null),
  referenceType: z.enum(['QRR', 'SCOR', 'NON']).default('NON'),
  currency: z.enum(['CHF', 'EUR']).default('CHF'),
  qrLanguage: z.enum(['DE', 'FR', 'IT', 'EN']).default('EN'),
  invoicePrefix: trimmed(20).default(''),
  nextNumber: z.number().int().min(1).max(999_999_999).default(1),
  paymentTermDays: z.number().int().min(0).max(365).default(30),
  defaultVatRate: z.number().min(0).max(100).default(8.1),
  vatIncluded: z.boolean().default(false),
  roundTo5Cents: z.boolean().default(false),
  footerNote: trimmed(500).default(''),
  lineGroups: z.array(presetLineGroupSchema).max(30).default([]),
});

export const clientSchema = z.object({
  name: trimmed(70).min(1, 'A client needs a name.'),
  email: z.union([email(), z.literal('')]).default(''),
  address: addressSchema,
  notes: trimmed(1000).default(''),
});

export const itemSchema = z.object({
  description: trimmed(500).default(''),
  quantity: z.number().min(-MAX_QUANTITY).max(MAX_QUANTITY).default(0),
  unit: trimmed(20).default(''),
  unitPrice: amount().default(0),
  vatRate: z.number().min(0).max(100).default(0),
});

export const groupSchema = z.object({
  title: trimmed(120).default(''),
  showTitle: z.boolean().default(true),
  simpleItems: z.boolean().default(false),
  items: z.array(itemSchema).max(200),
});

export const invoiceSchema = z.object({
  presetId: objectId('Pick a company preset.'),
  clientId: z.union([objectId('Pick a client.'), z.literal('')]).nullable().default(null),
  number: trimmed(30).optional(),
  issueDate: z.coerce.date(),
  dueDate: z.coerce.date(),
  debtor: partySchema,
  groups: z.array(groupSchema).min(1, 'Add at least one group of line items.').max(50),
  currency: z.enum(['CHF', 'EUR']).optional(),
  qrLanguage: z.enum(['DE', 'FR', 'IT', 'EN']).optional(),
  referenceType: z.enum(['QRR', 'SCOR', 'NON']).optional(),
  /** Your own key for the reference; the check digits are added server-side. */
  referenceKey: trimmed(25).default(''),
  vatIncluded: z.boolean().default(false),
  discountPercent: z.number().min(0).max(100).default(0),
  roundTo5Cents: z.boolean().default(false),
  message: trimmed(140).default(''),
  notes: trimmed(2000).default(''),
  /** Work entries this invoice bills; set once created, never sent for an edit. */
  sourceEntryIds: z.array(objectId('Invalid entry id.')).max(200).optional(),
});

export const workEntrySchema = z.object({
  presetId: objectId('Pick a company preset.'),
  clientId: objectId('Pick a client.'),
  groupName: trimmed(60).min(1, 'Pick a group.'),
  quantity: z.number().gt(0, 'Enter a quantity greater than zero.').max(MAX_QUANTITY),
  note: trimmed(500).default(''),
  entryDate: z.coerce.date(),
});

export const settingsSchema = z.object({
  language: z.enum(['DE', 'FR', 'IT', 'EN']),
});

/* --------------------------------------------------------------- account */

// Only bounds the input; lib/validation.ts decides what a good password is.
const password = z.string().max(1000).default('');
const accountEmail = z.string().trim().toLowerCase().max(254, 'Enter a valid email address.').default('');
const linkToken = z.string().trim().min(1, 'That link is missing its token.').max(200);

export const registerSchema = z.object({ token: linkToken, name: trimmed(70).default(''), password });
export const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).email('Enter a valid email address.'),
});
export const emailOnlySchema = z.object({ email: accountEmail });
export const verifyEmailSchema = z.object({ token: linkToken });
export const resetPasswordSchema = z.object({ token: linkToken, password });
export const changePasswordSchema = z.object({ currentPassword: password, newPassword: password });
export const deleteAccountSchema = z.object({ password });

/** Turns a ZodError into the single message the UI shows. */
export function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  return issue?.message ?? 'Some fields are invalid.';
}
