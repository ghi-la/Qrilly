import mongoose, { Schema, model, models } from 'mongoose';
import type { Currency, QrLanguage, ReferenceType } from './qrbill';
import type { InvoiceGroup } from './totals';

/* ------------------------------------------------------------------ types */

export interface Address {
  street: string;
  buildingNumber: string;
  zip: string;
  city: string;
  country: string;
}

export interface Party {
  name: string;
  email?: string;
  address: Address;
}

/** A standard line-item group template a business bills under (see CompanyPresetDoc.lineGroups). */
export interface PresetLineGroup {
  name: string;
  unit: string;
  unitPrice: number;
  vatRate: number;
}

export interface UserDoc {
  name?: string;
  email: string;
  passwordHash: string;
  encDekMaster?: string;
  encDekMasterIv?: string;
  emailVerified: boolean;
  emailVerificationTokenHash?: string;
  emailVerificationExpires?: Date;
  emailVerificationSentAt?: Date;
  passwordResetTokenHash?: string;
  passwordResetExpires?: Date;
  passwordResetSentAt?: Date;
  /** Bumped on a password change; sessions issued under an older value are void. */
  tokenVersion?: number;
  /** Set until the address is confirmed; an account that never is gets deleted then. */
  unverifiedUntil?: Date;
  locale?: string;
  /** App-wide language; also the default language for newly created presets. */
  language: QrLanguage;
}

export interface FileAssetDoc {
  userId: mongoose.Types.ObjectId;
  name?: string;
  mime: string;
  size: number;
  /** base64 - see the note on the schema below. */
  data: string;
}

export interface CompanyPresetDoc {
  userId: mongoose.Types.ObjectId;
  name: string;
  isDefault: boolean;
  creditor: Party;
  iban: string;
  vatNumber: string;
  phone: string;
  website: string;
  logoFileId?: mongoose.Types.ObjectId | null;
  referenceType: ReferenceType;
  currency: Currency;
  qrLanguage: QrLanguage;
  invoicePrefix: string;
  nextNumber: number;
  paymentTermDays: number;
  defaultVatRate: number;
  vatIncluded: boolean;
  roundTo5Cents: boolean;
  footerNote: string;
  /** Standard groups every invoice from this preset starts with; see PresetLineGroup. */
  lineGroups: PresetLineGroup[];
}

export interface ClientDoc {
  userId: mongoose.Types.ObjectId;
  name: string;
  email: string;
  address: Address;
  notes: string;
  encVersion: number;
}

export interface InvoiceDoc {
  userId: mongoose.Types.ObjectId;
  presetId: mongoose.Types.ObjectId;
  clientId?: mongoose.Types.ObjectId | null;
  number: string;
  issueDate: Date;
  dueDate: Date;
  creditor: Party;
  debtor: Party;
  iban: string;
  vatNumber: string;
  logoFileId?: mongoose.Types.ObjectId | null;
  footerNote: string;
  referenceType: ReferenceType;
  reference: string;
  currency: Currency;
  qrLanguage: QrLanguage;
  groups: InvoiceGroup[];
  vatIncluded: boolean;
  discountPercent: number;
  roundTo5Cents: boolean;
  message: string;
  notes: string;
  totals: { net: number; vatTotal: number; total: number };
  /** The moment the invoice is gone: never served after it, then removed by a TTL index. */
  expiresAt: Date;
  encVersion: number;
}

/**
 * A quick log of work done - "2 hours of Consulting for Acme" - entered right
 * after the job is finished, without going through the invoice editor. It
 * doesn't become a bill until the user picks a batch of these (all under the
 * same preset and client) and turns them into one from the entries page.
 */
export interface WorkEntryDoc {
  userId: mongoose.Types.ObjectId;
  presetId: mongoose.Types.ObjectId;
  clientId: mongoose.Types.ObjectId;
  groupName: string;
  /** Snapshotted from the preset's matching line group when the entry was logged. */
  unit: string;
  unitPrice: number;
  vatRate: number;
  quantity: number;
  note: string;
  entryDate: Date;
  billed: boolean;
  invoiceId?: mongoose.Types.ObjectId | null;
  /** Set only while billed, to the invoice's own expiry, so both disappear together. */
  expiresAt?: Date | null;
  encVersion: number;
}

/** Permission for one address to sign up, deleted once used or expired. */
export interface InviteDoc {
  email: string;
  tokenHash: string;
  expiresAt: Date;
}

/** One throttling counter; `_id` is a keyed hash, never a readable IP or address. */
export interface RateLimitDoc {
  _id: string;
  count: number;
  expiresAt: Date;
}

/* ---------------------------------------------------------------- schemas */

const AddressSchema = new Schema<Address>(
  {
    street: { type: String, default: '' },
    buildingNumber: { type: String, default: '' },
    zip: { type: String, default: '' },
    city: { type: String, default: '' },
    country: { type: String, default: 'CH' },
  },
  { _id: false },
);

const PartySchema = new Schema<Party>(
  {
    name: { type: String, default: '' },
    email: { type: String, default: '' },
    address: { type: AddressSchema, default: () => ({}) },
  },
  { _id: false },
);

const ItemSchema = new Schema(
  {
    description: { type: String, default: '' },
    quantity: { type: Number, default: 1 },
    unit: { type: String, default: '' },
    unitPrice: { type: Number, default: 0 },
    vatRate: { type: Number, default: 0 },
  },
  { _id: false },
);

const GroupSchema = new Schema(
  {
    title: { type: String, default: '' },
    showTitle: { type: Boolean, default: true },
    simpleItems: { type: Boolean, default: false },
    items: { type: [ItemSchema], default: [] },
  },
  { _id: false },
);

const PresetLineGroupSchema = new Schema<PresetLineGroup>(
  {
    name: { type: String, required: true },
    unit: { type: String, default: '' },
    unitPrice: { type: Number, default: 0 },
    vatRate: { type: Number, default: 0 },
  },
  { _id: false },
);

const UserSchema = new Schema<UserDoc>(
  {
    name: String,
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },

    // Envelope encryption key material - see lib/serverCrypto.ts.
    encDekMaster: String,
    encDekMasterIv: String,

    emailVerified: { type: Boolean, default: false },
    emailVerificationTokenHash: String,
    emailVerificationExpires: Date,
    emailVerificationSentAt: Date,
    passwordResetTokenHash: String,
    passwordResetExpires: Date,
    passwordResetSentAt: Date,
    tokenVersion: { type: Number, default: 0 },
    unverifiedUntil: Date,

    locale: { type: String, default: 'en-CH' },
    language: { type: String, enum: ['DE', 'FR', 'IT', 'EN'], default: 'EN' },
  },
  { timestamps: true },
);

// An unconfirmed account may belong to nobody who can use it, so it isn't kept. The filter makes sure a confirmed one can never be caught by this.
UserSchema.index(
  { unverifiedUntil: 1 },
  { expireAfterSeconds: 0, partialFilterExpression: { emailVerified: false } },
);

/**
 * Logos live in their own collection rather than on the company preset, so an invoice
 * can pin the exact logo it was issued with. Files are immutable: replacing a
 * logo creates a new document and leaves old invoices pointing at the old one.
 */
const FileAssetSchema = new Schema<FileAssetDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: String,
    mime: { type: String, required: true },
    size: { type: Number, required: true },
    data: { type: String, required: true },
  },
  { timestamps: true },
);

/** A company the user bills as: who is billing, from which account, with what defaults. */
const CompanyPresetSchema = new Schema<CompanyPresetDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: true },
    isDefault: { type: Boolean, default: false },

    creditor: { type: PartySchema, default: () => ({}) },
    iban: { type: String, required: true },
    vatNumber: { type: String, default: '' },
    phone: { type: String, default: '' },
    website: { type: String, default: '' },
    logoFileId: { type: Schema.Types.ObjectId, ref: 'FileAsset', default: null },

    referenceType: { type: String, enum: ['QRR', 'SCOR', 'NON'], default: 'NON' },
    currency: { type: String, enum: ['CHF', 'EUR'], default: 'CHF' },
    qrLanguage: { type: String, enum: ['DE', 'FR', 'IT', 'EN'], default: 'EN' },

    invoicePrefix: { type: String, default: '' },
    nextNumber: { type: Number, default: 1 },
    paymentTermDays: { type: Number, default: 30 },
    defaultVatRate: { type: Number, default: 8.1 },
    vatIncluded: { type: Boolean, default: false },
    roundTo5Cents: { type: Boolean, default: false },
    footerNote: { type: String, default: '' },
    lineGroups: { type: [PresetLineGroupSchema], default: [] },
  },
  { timestamps: true },
);

const ClientSchema = new Schema<ClientDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, default: '' },
    email: { type: String, default: '' },
    address: { type: AddressSchema, default: () => ({}) },
    notes: { type: String, default: '' },
    encVersion: { type: Number, default: 0 },
  },
  { timestamps: true },
);

/**
 * Everything needed to render the PDF, kept only until `expiresAt`. This is
 * not an archive: the user downloads the document and the record goes away.
 */
const InvoiceSchema = new Schema<InvoiceDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    presetId: { type: Schema.Types.ObjectId, ref: 'CompanyPreset', required: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', default: null },

    number: { type: String, required: true },
    issueDate: { type: Date, required: true },
    dueDate: { type: Date, required: true },

    // Snapshots, not references: editing a company preset must not silently
    // change an invoice that was already generated from it.
    creditor: { type: PartySchema, default: () => ({}) },
    debtor: { type: PartySchema, default: () => ({}) },
    iban: { type: String, required: true },
    vatNumber: { type: String, default: '' },
    logoFileId: { type: Schema.Types.ObjectId, ref: 'FileAsset', default: null },
    footerNote: { type: String, default: '' },

    referenceType: { type: String, enum: ['QRR', 'SCOR', 'NON'], default: 'NON' },
    reference: { type: String, default: '' },
    currency: { type: String, enum: ['CHF', 'EUR'], default: 'CHF' },
    qrLanguage: { type: String, enum: ['DE', 'FR', 'IT', 'EN'], default: 'EN' },

    groups: { type: [GroupSchema], default: [] },
    vatIncluded: { type: Boolean, default: false },
    discountPercent: { type: Number, default: 0 },
    roundTo5Cents: { type: Boolean, default: false },
    message: { type: String, default: '' },
    notes: { type: String, default: '' },

    // Denormalised for list views; recomputed on every save from the line
    // items, which remain the source of truth.
    totals: {
      net: { type: Number, default: 0 },
      vatTotal: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },

    expiresAt: { type: Date, required: true },

    encVersion: { type: Number, default: 0 },
  },
  { timestamps: true },
);

// Per company: two companies can each have their own 2026-0001.
InvoiceSchema.index({ userId: 1, presetId: 1, number: 1 }, { unique: true });
InvoiceSchema.index({ userId: 1, issueDate: -1 });
// MongoDB removes the document once `expiresAt` has passed. Its sweep runs
// about once a minute, so reads also filter on the date (see liveInvoices).
InvoiceSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const WorkEntrySchema = new Schema<WorkEntryDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    presetId: { type: Schema.Types.ObjectId, ref: 'CompanyPreset', required: true },
    clientId: { type: Schema.Types.ObjectId, ref: 'Client', required: true },

    groupName: { type: String, required: true },
    unit: { type: String, default: '' },
    unitPrice: { type: Number, default: 0 },
    vatRate: { type: Number, default: 0 },
    quantity: { type: Number, default: 0 },
    note: { type: String, default: '' },
    entryDate: { type: Date, required: true },

    billed: { type: Boolean, default: false },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', default: null },
    expiresAt: { type: Date, default: null },

    encVersion: { type: Number, default: 0 },
  },
  { timestamps: true },
);

WorkEntrySchema.index({ userId: 1, presetId: 1, clientId: 1, billed: 1 });
// Unbilled hours have no date here, and a TTL index ignores those.
WorkEntrySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const InviteSchema = new Schema<InviteDoc>({
  email: { type: String, required: true, unique: true },
  tokenHash: { type: String, required: true, index: true },
  expiresAt: { type: Date, required: true },
});
InviteSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const RateLimitSchema = new Schema<RateLimitDoc>({
  _id: { type: String, required: true },
  count: { type: Number, required: true },
  expiresAt: { type: Date, required: true },
});
RateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// `models.X ??` keeps hot reload from redefining a model that already exists.
export const User = (models.User as mongoose.Model<UserDoc>) ?? model<UserDoc>('User', UserSchema);
export const FileAsset =
  (models.FileAsset as mongoose.Model<FileAssetDoc>) ??
  model<FileAssetDoc>('FileAsset', FileAssetSchema);
export const CompanyPreset =
  (models.CompanyPreset as mongoose.Model<CompanyPresetDoc>) ??
  model<CompanyPresetDoc>('CompanyPreset', CompanyPresetSchema);
export const Client =
  (models.Client as mongoose.Model<ClientDoc>) ?? model<ClientDoc>('Client', ClientSchema);
export const Invoice =
  (models.Invoice as mongoose.Model<InvoiceDoc>) ?? model<InvoiceDoc>('Invoice', InvoiceSchema);
export const WorkEntry =
  (models.WorkEntry as mongoose.Model<WorkEntryDoc>) ??
  model<WorkEntryDoc>('WorkEntry', WorkEntrySchema);

export const Invite =
  (models.Invite as mongoose.Model<InviteDoc>) ?? model<InviteDoc>('Invite', InviteSchema);
export const RateLimit =
  (models.RateLimit as mongoose.Model<RateLimitDoc>) ??
  model<RateLimitDoc>('RateLimit', RateLimitSchema);

export type { Currency, QrLanguage, ReferenceType };
