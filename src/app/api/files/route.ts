import { FileAsset } from '@/lib/models';
import { purgeUnusedLogos } from '@/lib/files';
import { HttpError, assertRoom, ok, readBody, requireUser, route, throttle } from '@/lib/api';
import { MAX_LOGO_SIDE, inspectImage } from '@/lib/image';

export const runtime = 'nodejs';

const MAX_BYTES = 600 * 1024;
/** The file plus the multipart envelope around it. */
const MAX_BODY_BYTES = MAX_BYTES + 16 * 1024;
/** Uploads not saved into a preset linger for an hour; this is far above normal use. */
const MAX_FILES = 30;

/**
 * Logos are small, so they live in Mongo as base64 rather than pulling an
 * object store into a deployment that otherwise needs nothing but a database.
 * Files are immutable: uploading a replacement creates a new document, which
 * is what lets an old invoice keep rendering with the logo it was issued with.
 */
export const POST = route(async (req: Request) => {
  const userId = await requireUser();
  await throttle(`upload:${userId}`, 30, 60 * 60_000);

  const body = await readBody(req, MAX_BODY_BYTES);
  const form = await new Response(new Uint8Array(body), {
    headers: { 'Content-Type': req.headers.get('content-type') ?? '' },
  })
    .formData()
    .catch(() => {
      throw new HttpError(400, 'No file was uploaded.');
    });
  const file = form.get('file');

  if (!(file instanceof File)) throw new HttpError(400, 'No file was uploaded.');
  if (file.size > MAX_BYTES) throw new HttpError(400, 'Logos must be smaller than 600 KB.');

  const buffer = Buffer.from(await file.arrayBuffer());

  // The type comes from the bytes: trusting the browser's Content-Type would
  // let an arbitrary payload through under an image label.
  const image = inspectImage(buffer);
  if ('problem' in image) {
    throw new HttpError(
      400,
      image.problem === 'tooLarge'
        ? `Logos can be at most ${MAX_LOGO_SIDE} x ${MAX_LOGO_SIDE} pixels.`
        : 'Logos must be valid PNG, JPEG or WebP images.',
    );
  }

  await purgeUnusedLogos(userId);
  await assertRoom(FileAsset, userId, MAX_FILES, 'uploaded logos');
  const asset = await FileAsset.create({
    userId,
    name: file.name.slice(0, 120),
    mime: image.mime,
    size: file.size,
    data: buffer.toString('base64'),
  });

  return ok({ _id: String(asset._id), mime: asset.mime, size: asset.size }, 201);
});
