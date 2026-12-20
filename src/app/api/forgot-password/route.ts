import { after } from 'next/server';
import { emailResetLink } from '@/lib/accounts';
import { ok, parseBody, route, throttle } from '@/lib/api';
import { appUrl } from '@/lib/appUrl';
import { clientIp } from '@/lib/rateLimit';
import { emailOnlySchema } from '@/lib/schemas';

export const runtime = 'nodejs';

export const POST = route(async (req: Request) => {
  await throttle(`forgot:${clientIp(req)}`, 5, 60 * 60_000);
  const { email } = await parseBody(req, emailOnlySchema);

  // Same answer, after the same time, whether or not the address has an account.
  const resetUrl = appUrl('/reset-password', req);
  after(() =>
    emailResetLink(email, resetUrl).catch((err) =>
      console.error('[forgot-password] Failed to send:', err),
    ),
  );
  return ok({ sent: true });
});
