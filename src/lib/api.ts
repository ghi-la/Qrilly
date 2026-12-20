import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import type { z } from 'zod';
import { auth } from './auth';
import { connectDB } from './db';
import { adminEmail } from './invites';
import { User } from './models';
import { rateLimit } from './rateLimit';
import { firstIssue } from './schemas';

/** Roomy for the longest invoice, far below what would strain the parser. */
const MAX_JSON_BYTES = 1024 * 1024;

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Connects to the database and returns the signed-in user's id. */
export async function requireUser() {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) throw new HttpError(401, 'Sign in to continue.');
  await connectDB();
  return new mongoose.Types.ObjectId(id);
}

/** Like `requireUser`, for the one account named in ADMIN_EMAIL. */
export async function requireAdmin() {
  const userId = await requireUser();
  const email = adminEmail();
  if (!email || !(await User.exists({ _id: userId, email, emailVerified: true }))) {
    throw new HttpError(403, 'Only the administrator can do this.');
  }
  return userId;
}

/** Refuses with a 429 once `key` has been used more than `limit` times in the window. */
export async function throttle(key: string, limit: number, windowMs: number) {
  if (!(await rateLimit(key, limit, windowMs))) {
    throw new HttpError(429, 'Too many attempts. Try again later.');
  }
}

/** Keeps one account from filling the database everyone shares. */
export async function assertRoom(
  model: { countDocuments(filter: { userId: mongoose.Types.ObjectId }): PromiseLike<number> },
  userId: mongoose.Types.ObjectId,
  max: number,
  what: string,
) {
  if ((await model.countDocuments({ userId })) >= max) {
    throw new HttpError(409, `You have reached the limit of ${max} ${what}. Delete some first.`);
  }
}

/** Reads a request body, giving up as soon as it passes `maxBytes`. */
export async function readBody(req: Request, maxBytes: number): Promise<Buffer> {
  const tooLarge = new HttpError(413, 'That request is too large.');
  if (Number(req.headers.get('content-length')) > maxBytes) throw tooLarge;

  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = req.body?.getReader();
  // The declared length is optional and up to the caller, so count as well.
  for (let part = await reader?.read(); reader && part && !part.done; part = await reader.read()) {
    size += part.value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw tooLarge;
    }
    chunks.push(part.value);
  }
  return Buffer.concat(chunks);
}

async function readJson(req: Request): Promise<unknown> {
  const body = await readBody(req, MAX_JSON_BYTES);
  try {
    return JSON.parse(body.toString('utf8'));
  } catch {
    throw new HttpError(400, 'The request is not valid JSON.');
  }
}

/** Reads and validates a JSON body; nothing unvalidated gets past this. */
export async function parseBody<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) throw new HttpError(400, firstIssue(parsed.error));
  return parsed.data;
}

/**
 * Like `parseBody`, for updates that send only some fields. Schema defaults
 * are for creating: filling one in here would overwrite a stored value the
 * request never mentioned, so only keys that were really sent are returned.
 */
export async function parsePartialBody<T extends z.ZodObject>(req: Request, schema: T) {
  const body = await readJson(req);
  const parsed = schema.partial().safeParse(body);
  if (!parsed.success) throw new HttpError(400, firstIssue(parsed.error));
  const sent = new Set(Object.keys(body as object));
  return Object.fromEntries(
    Object.entries(parsed.data).filter(([key]) => sent.has(key)),
  ) as Partial<z.infer<T>>;
}

/**
 * The session cookie is SameSite=Lax, but "same site" includes every other
 * subdomain of the domain this runs on. Writes must come from this origin.
 */
function assertSameOrigin(req: Request) {
  if (req.method === 'GET' || req.method === 'HEAD') return;
  const refused = new HttpError(403, 'That request did not come from Qrilly.');

  const site = req.headers.get('sec-fetch-site');
  if (site) {
    if (site !== 'same-origin' && site !== 'none') throw refused;
    return;
  }
  // Browsers without fetch metadata still send Origin on writes. Requests with
  // neither don't come from a web page, so there is no victim's cookie to ride.
  const origin = req.headers.get('origin');
  if (!origin) return;
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  if (!URL.canParse(origin) || new URL(origin).host !== host) throw refused;
}

/**
 * Wraps a route handler: refuses cross-site writes, turns thrown errors into
 * clean JSON responses, and keeps personal data out of every cache.
 */
export function route<T extends unknown[]>(
  handler: (...args: T) => Promise<NextResponse | Response>,
) {
  const respond = async (...args: T) => {
    try {
      // Next always passes the request, also to handlers that don't declare it.
      assertSameOrigin((args as unknown as [Request])[0]);
      return await handler(...args);
    } catch (err) {
      if (err instanceof HttpError) {
        return NextResponse.json({ error: err.message }, { status: err.status });
      }
      // Mongo's duplicate-key error is the only 500 that's really a conflict.
      if (typeof err === 'object' && err !== null && (err as { code?: number }).code === 11000) {
        const keys = Object.keys((err as { keyPattern?: Record<string, unknown> }).keyPattern ?? {});
        const message = keys.includes('number')
          ? 'That invoice number is already used.'
          : keys.includes('email')
            ? 'That email is already registered. Sign in instead.'
            : 'That record already exists.';
        return NextResponse.json({ error: message }, { status: 409 });
      }
      // Logged, not returned: internal messages name collections, fields and hosts.
      console.error(err);
      return NextResponse.json({ error: 'Something went wrong. Try again.' }, { status: 500 });
    }
  };

  return async (...args: T) => {
    const res = await respond(...args);
    res.headers.set('Cache-Control', 'no-store');
    return res;
  };
}

export const ok = (data: unknown, status = 200) => NextResponse.json(data, { status });

/** Parses a list of ids, rejecting the whole request if any one is malformed. */
export function requireOids(values: unknown[], label = 'record') {
  return values.map((value) => requireOid(value, label));
}

export function oid(value: unknown) {
  if (!mongoose.isObjectIdOrHexString(value)) return null;
  return new mongoose.Types.ObjectId(String(value));
}

/** Every document read is scoped to the owner, so an id alone is never enough. */
export function requireOid(value: unknown, label = 'record') {
  const id = oid(value);
  if (!id) throw new HttpError(400, `Invalid ${label} id.`);
  return id;
}
