import zlib from 'node:zlib';

/** Far beyond what prints in a 150 x 55 pt box, small enough to decode cheaply. */
export const MAX_LOGO_SIDE = 3000;

export type ImageCheck = { mime: string } | { problem: 'invalid' | 'tooLarge' };

/**
 * Identifies an image by its own bytes and bounds what decoding it can cost.
 * A few hundred KB of PNG can inflate to gigabytes, and pdfkit inflates the
 * whole stream whatever size the header claims, so both are checked.
 */
export function inspectImage(buffer: Buffer): ImageCheck {
  try {
    const found = readPng(buffer) ?? readJpeg(buffer) ?? readWebp(buffer);
    if (!found || found.width < 1 || found.height < 1) return { problem: 'invalid' };
    if (found.width > MAX_LOGO_SIDE || found.height > MAX_LOGO_SIDE) return { problem: 'tooLarge' };
    if (found.pixels && !inflatesWithin(found.pixels.data, found.pixels.maxBytes)) return { problem: 'invalid' };
    return { mime: found.mime };
  } catch {
    // Truncated or malformed: reads past the end throw.
    return { problem: 'invalid' };
  }
}

interface Found {
  mime: string;
  width: number;
  height: number;
  pixels?: { data: Buffer; maxBytes: number };
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PNG_CHANNELS: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

function readPng(buffer: Buffer): Found | null {
  if (!buffer.subarray(0, 8).equals(PNG_SIGNATURE)) return null;

  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);
  const channels = PNG_CHANNELS[buffer[25]];
  if (!channels) throw new Error('Unknown PNG colour type.');

  const data: Buffer[] = [];
  for (let at = 8; at + 8 <= buffer.length; ) {
    const length = buffer.readUInt32BE(at);
    if (buffer.toString('latin1', at + 4, at + 8) === 'IDAT') data.push(buffer.subarray(at + 8, at + 8 + length));
    at += length + 12;
  }

  const rowBytes = Math.ceil((width * channels * buffer[24]) / 8) + 1;
  // Interlacing splits rows into passes, each with its own filter bytes.
  return { mime: 'image/png', width, height, pixels: { data: Buffer.concat(data), maxBytes: rowBytes * height * 2 + 1024 } };
}

function readJpeg(buffer: Buffer): Found | null {
  if (buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) return null;
  for (let at = 2; ; ) {
    if (buffer.readUInt8(at) !== 0xff) throw new Error('Lost the JPEG marker sequence.');
    const marker = buffer.readUInt8(at + 1);
    if (marker === 0xff) {
      at += 1; // fill byte
      continue;
    }
    // SOF0-SOF15 hold the size; C4, C8 and CC share the range but are not frames.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { mime: 'image/jpeg', height: buffer.readUInt16BE(at + 5), width: buffer.readUInt16BE(at + 7) };
    }
    at += 2 + buffer.readUInt16BE(at + 2);
  }
}

function readWebp(buffer: Buffer): Found | null {
  if (buffer.toString('latin1', 0, 4) !== 'RIFF' || buffer.toString('latin1', 8, 12) !== 'WEBP') return null;
  const mime = 'image/webp';
  const format = buffer.toString('latin1', 12, 16);
  if (format === 'VP8X') {
    return { mime, width: buffer.readUIntLE(24, 3) + 1, height: buffer.readUIntLE(27, 3) + 1 };
  }
  if (format === 'VP8L') {
    const bits = buffer.readUInt32LE(21);
    return { mime, width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  if (format === 'VP8 ') {
    return { mime, width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff };
  }
  return null;
}

function inflatesWithin(data: Buffer, maxOutputLength: number): boolean {
  try {
    zlib.inflateSync(data, { maxOutputLength });
    return true;
  } catch {
    return false;
  }
}
