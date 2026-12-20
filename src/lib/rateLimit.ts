import crypto from 'node:crypto';
import { connectDB } from './db';
import { RateLimit } from './models';

/**
 * Fixed-window rate limiting. The counters live in MongoDB because serverless
 * instances don't share memory: an in-memory count resets with every new
 * instance, which is exactly what a burst of guesses causes.
 *
 * Keys are HMACed, so the collection holds no readable IP or email address,
 * and a TTL index drops each counter once its window is over.
 */
export async function rateLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
  await connectDB();
  const _id = crypto.createHmac('sha256', process.env.AUTH_SECRET ?? '').update(key).digest('hex');

  const hit = async () => {
    const now = new Date();
    const open = { $gt: ['$expiresAt', now] };
    // One atomic step: count within the open window, or start a new one.
    const bucket = await RateLimit.collection.findOneAndUpdate(
      { _id: _id as never },
      [
        {
          $set: {
            count: { $cond: [open, { $add: ['$count', 1] }, 1] },
            expiresAt: { $cond: [open, '$expiresAt', new Date(now.getTime() + windowMs)] },
          },
        },
      ],
      { upsert: true, returnDocument: 'after' },
    );
    return (bucket?.count ?? 1) <= limit;
  };

  try {
    return await hit();
  } catch (err) {
    // Two first hits raced to insert the same counter; the loser counts again.
    if ((err as { code?: number }).code === 11000) return hit();
    throw err;
  }
}

/** Vercel overwrites x-forwarded-for, so the first hop is the real client. */
export function clientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') ?? 'unknown';
}
