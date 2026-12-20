import { Client } from '@/lib/models';
import { assertRoom, ok, parseBody, requireUser, route } from '@/lib/api';
import { clientSchema } from '@/lib/schemas';
import { CLIENT_ENCRYPTED_PATHS, decryptDoc, encryptDoc, getUserDek } from '@/lib/serverCrypto';

export const runtime = 'nodejs';

const MAX_CLIENTS = 1000;

export const GET = route(async () => {
  const userId = await requireUser();
  const docs = await Client.find({ userId }).sort({ updatedAt: -1 }).lean();
  const dek = await getUserDek(userId);
  const clients = await Promise.all(
    docs.map((doc) => decryptDoc(dek, doc as unknown as Record<string, unknown>, CLIENT_ENCRYPTED_PATHS)),
  );
  // Names only become sortable once they're back in plaintext.
  clients.sort((a, b) => String(a.name ?? '').localeCompare(String(b.name ?? '')));
  return ok(clients);
});

export const POST = route(async (req: Request) => {
  const userId = await requireUser();
  const input = await parseBody(req, clientSchema);
  await assertRoom(Client, userId, MAX_CLIENTS, 'clients');

  const dek = await getUserDek(userId);
  const encrypted = await encryptDoc(dek, input, CLIENT_ENCRYPTED_PATHS);
  const client = await Client.create({ ...encrypted, userId });
  return ok({ ...input, _id: String(client._id) }, 201);
});
