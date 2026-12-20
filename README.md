# Qrilly

Swiss QR-bill generator on Next.js. Sign in, fill in your company preset (logo,
address, IBAN, numbering, VAT defaults), and generate invoices whose line items are grouped
the way the work is actually billed — consulting in hours in one group, travel
per kilometre in the next, each with its own subtotal.

Qrilly only generates invoices; it neither archives nor sends them. An invoice
can be downloaded (and corrected) for **7 days** after it is created, then it
is deleted together with the hours it billed. Sending the PDF is up to the user.

---

## Setup

### 1. Install

```bash
npm install
cp .env.example .env.local
```

### 2. MongoDB Atlas

Create a free cluster, add a database user, and allow network access from
`0.0.0.0/0` (Vercel's functions don't have fixed egress IPs on the Hobby plan).
Copy the connection string into `MONGODB_URI` and **add the database name after
the host** — without it Atlas silently uses `test`:

```
mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/qrilly?retryWrites=true&w=majority
```

Indexes (including the unique one on invoice numbers per user) are created by
Mongoose on first connection. No migration step.

### 3. Generate the two keys

```bash
openssl rand -base64 32   # -> AUTH_SECRET
openssl rand -base64 32   # -> ENCRYPTION_MASTER_KEY
```

`ENCRYPTION_MASTER_KEY` wraps every user's data-encryption key. **Never rotate
it without re-wrapping each user's DEK first**, or their encrypted invoices
become permanently unreadable.

### 4. Account email (optional)

Used only for the sign-up confirmation and password reset links.

Sign up at [resend.com](https://resend.com) (free tier: 100 emails/day, no card),
add and verify your sending domain, then set `RESEND_API_KEY` and `EMAIL_FROM`.

Without a key, development logs the link to the server console. Production sends
nothing and logs an error instead: the links sign people in, so they must not
end up in logs.

### 5. Run

```bash
npm run dev
```

There is no open sign-up. Set `ADMIN_EMAIL` to your own address, then create the
link for your account:

```bash
npm run invite
```

Open it, sign up, click the link in your inbox (or copy it from the console), sign in.
Your company preset is created when you confirm your address — open **Settings** and put your real IBAN
and address in before generating anything.

---

## Deploying to Vercel

Import the repo, then set the environment variables in **Settings → Environment
Variables**: `MONGODB_URI`, `AUTH_SECRET`, `ENCRYPTION_MASTER_KEY`, `ADMIN_EMAIL`,
`RESEND_API_KEY` and `EMAIL_FROM`. Anywhere
other than Vercel, also set `APP_URL` to the public address of the app. No build
configuration is needed; `next.config.mjs` already carries the two settings that
matter for this stack:

- `serverExternalPackages` keeps mongoose, bcryptjs, pdfkit and swissqrbill out
  of the bundler.
- `outputFileTracingIncludes` ships pdfkit's AFM font metrics with the PDF
  routes. Without it, PDF generation throws `ENOENT .../Helvetica.afm` **in
  production only** — the tracer can't see those runtime file reads.

### Inviting people

Signed in as `ADMIN_EMAIL`, open **Settings → Invitations**, enter an address and
send the link it gives you yourself. Each link works once, only for that address,
for 7 days, and can be withdrawn until it is used. Without `ADMIN_EMAIL`, nobody
can be invited. The legal pages describe the app as a private instance run by
whoever sent the invitation, so only invite people who know you.

---

## The QR bill

All three reference schemes are supported, with the standard's constraints
enforced in both directions:

| Type | When | Notes |
|------|------|-------|
| **QRR** | QR-IBAN accounts (institution id 30000–31999) | 27 digits, recursive mod-10 check digit. Required on a QR-IBAN. |
| **SCOR** | Ordinary IBANs | ISO 11649 creditor reference (`RF…`), mod-97 check. |
| **NON** | Ordinary IBANs | No structured reference; the invoice number goes in the message field. |

`src/lib/qrbill.ts` is pure — no Node or database imports — so the same
validation runs in the browser while you type and again on the server before
anything is written. The slip itself is drawn by
[`swissqrbill`](https://github.com/schoero/swissqrbill), which validates the
payment data against the specification and throws on anything non-compliant.

The payment part owns the bottom 105 mm of the page, so every page reserves that
strip and the slip lands under the content of the last one.

---

## Security

Modelled on [Ledgerly](https://github.com/ghi-la/Ledgerly):

- **Envelope encryption.** `ENCRYPTION_MASTER_KEY` (AES-GCM) wraps a per-user
  data-encryption key stored on the account. Debtor names, addresses and emails,
  line-item descriptions, group titles, slip messages and notes are ciphertext
  at rest (`"<iv>.<ciphertext>"`, marked by `encVersion: 1`). Amounts stay in
  plaintext so lists and totals work without decrypting everything.
- **Passwords** are bcrypt-hashed. A missing account still runs a dummy compare,
  so wrong-password and no-such-user take the same time. Confirmation
  resends and password resets never reveal whether an address has an account
  either: the answer is always the same, and only the inbox owner is told.
- **Invite only.** Every sign-up needs an invitation, and the account gets the
  address the invitation was made for, whatever the request says. Only the hash of
  its token is stored. The account in `ADMIN_EMAIL` is the only one that can invite.
- **Email confirmation** is required before first sign-in. Only the SHA-256 hash
  of the token is stored, so a database leak doesn't hand out working links.
  Links are built from a configured address, never from the request's `Host`
  header. An account that is never confirmed is deleted after 7 days.
- **Sessions** are JWTs with a sliding expiry: 7 days with "keep me signed in",
  30 minutes of inactivity without. The Edge middleware uses a database-free
  config; the Credentials provider lives in the Node runtime.
- **Rate limiting** on sign-in (per IP *and* per address), every other account
  endpoint, uploads, exports and PDF rendering. The counters live in MongoDB, so
  all serverless instances share them; keys are HMACed and expire by TTL.
- **Cross-site writes** are refused from any other origin, sibling subdomains
  included, which `SameSite=Lax` cookies alone would let through.
- **Limits** on request size, on amounts, and on how many records one account
  can store.
- **Ownership** is part of every query (`{ _id, userId }`), never a check after
  the fact. An id alone never grants access to a record, a logo or a PDF.
- **Uploads** are identified by their bytes, not the browser's declared MIME type,
  capped at 600 KB and 3000 x 3000 pixels, and test-inflated so a small PNG can't
  expand into gigabytes when a PDF is rendered.
- **Headers**: CSP limited to `'self'`, with a per-request nonce for the inline
  scripts Next.js emits (inline styles stay allowed, Emotion needs them), HSTS, `nosniff`, `frame-ancestors 'none'`, restrictive
  permissions policy. API responses are never cached.

---

## Layout

```
src/
  app/
    (auth)/          login, register, verify-email
    (app)/           dashboard, entries, invoices, clients, settings   (auth-gated layout)
    api/             REST endpoints; invoices/[id]/pdf renders on demand
  components/        AppShell, InvoiceEditor, dialogs, shared UI
  lib/
    qrbill.ts        IBAN/QR-IBAN, QRR, SCOR — pure, shared client + server
    totals.ts        grouped line items, VAT, discounts, 0.05 rounding — shared
    pdf.ts           the only place a PDF is produced
    serverCrypto.ts  DEK envelope encryption
    models.ts        typed Mongoose schemas
    auth.ts          Credentials provider, throttling
    schemas.ts       Zod payload validation for every route
```

`totals.ts` is imported by both the editor and the renderer, so the number in
the sticky footer while you type is the number that gets printed.

---

## Notes and limits

- The 7-day limit lives in `src/lib/expiry.ts`. Every read filters on
  `expiresAt`, so an invoice disappears on time; a MongoDB TTL index deletes the
  record itself, normally within a minute or so. Billed hours carry the same
  date. Saving a correction does not extend it.
- Each user starts with one company preset and can have up to three
  (`src/lib/companyPresets.ts`). The last one cannot be deleted.
- Logos are stored base64 in Mongo (capped at 600 KB) rather than pulling an
  object store into a deployment that otherwise needs only a database. Files are
  immutable: uploading a replacement creates a new document, which is what lets
  an invoice keep rendering with the logo it was generated with until it expires.
- Invoice search runs in the browser over the loaded list: names are ciphertext in
  the database, so it could not be a query anyway.
- Currency is CHF or EUR — the QR-bill standard allows nothing else.
- UI conventions follow [Modern Web Guidance](https://github.com/GoogleChrome/modern-web-guidance),
  adapted to MUI. `src/components/form.tsx` holds the form behaviour: native
  validation, messages after the user leaves a field, submit always enabled.
- Invoice and work dates are calendar dates, stored as midnight UTC and only ever
  read in UTC (`src/lib/client.ts`).
- Fonts are a system stack, so the build has no network dependency and the CSP
  stays locked to `'self'`.
