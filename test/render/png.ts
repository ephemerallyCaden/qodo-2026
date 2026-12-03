// Minimal PNG for render goldens: 8-bit RGBA, not interlaced, filter 0 on every row. The encoder
// writes only that, and the decoder accepts only that, so a golden re-saved by another tool fails
// loudly instead of being half-read. Pixels are what's compared, never the PNG bytes.
import { crc32, deflateSync, inflateSync } from 'node:zlib';

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

export function chunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'latin1');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
  return Buffer.concat([head, data, crc]);
}

export function encodePng(width: number, height: number, rgba: Uint8Array): Buffer {
  if (rgba.length !== width * height * 4) throw new Error(`rgba has ${rgba.length} bytes, expected ${width * height * 4}`);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 6, 0, 0, 0], 8); // bit depth 8, colour type 6 (RGBA), deflate, filter method 0, no interlace
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) raw.set(rgba.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  return Buffer.concat([SIGNATURE, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

export function decodePng(png: Buffer): { width: number; height: number; rgba: Uint8Array } {
  if (!png.subarray(0, 8).equals(SIGNATURE)) throw new Error('not a PNG');
  let at = 8;
  let ihdr: Buffer | undefined;
  const idat: Buffer[] = [];
  for (;;) {
    if (at + 12 > png.length) throw new Error('PNG ends before IEND');
    const len = png.readUInt32BE(at);
    const type = png.toString('latin1', at + 4, at + 8);
    const data = png.subarray(at + 8, at + 8 + len);
    if (crc32(png.subarray(at + 4, at + 8 + len)) !== png.readUInt32BE(at + 8 + len)) throw new Error(`PNG ${type} chunk has a bad CRC`);
    at += 12 + len;
    if (type === 'IHDR') ihdr = data;
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
  }
  if (!ihdr) throw new Error('PNG has no IHDR');
  const width = ihdr.readUInt32BE(0), height = ihdr.readUInt32BE(4);
  if (!ihdr.subarray(8).equals(Buffer.from([8, 6, 0, 0, 0]))) throw new Error('only 8-bit RGBA, non-interlaced PNGs are supported');
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * 4;
  if (raw.length !== (stride + 1) * height) throw new Error(`PNG image data is ${raw.length} bytes, expected ${(stride + 1) * height}`);
  const rgba = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const row = y * (stride + 1);
    if (raw[row] !== 0) throw new Error(`PNG row ${y} uses filter ${raw[row]}; only filter 0 is supported`);
    rgba.set(raw.subarray(row + 1, row + 1 + stride), y * stride);
  }
  return { width, height, rgba };
}

/**
 * A browser screenshot as RGBA: 8-bit RGB or RGBA, non-interlaced, any row filter (decodePng reads only the
 * unfiltered RGBA PNGs the goldens are written as).
 */
export function decodeScreenshot(png: Buffer): { width: number; height: number; rgba: Uint8Array } {
  const chunks: Buffer[] = [];
  let ihdr: Buffer | null = null;
  for (let at = 8; at + 8 <= png.length;) {
    const len = png.readUInt32BE(at), type = png.toString('latin1', at + 4, at + 8), data = png.subarray(at + 8, at + 8 + len);
    if (type === 'IHDR') ihdr = data;
    else if (type === 'IDAT') chunks.push(data);
    at += 12 + len;
  }
  if (!ihdr) throw new Error('screenshot PNG has no IHDR');
  const width = ihdr.readUInt32BE(0), height = ihdr.readUInt32BE(4), depth = ihdr[8], kind = ihdr[9], interlace = ihdr[12];
  const bpp = kind === 6 ? 4 : kind === 2 ? 3 : 0;
  if (depth !== 8 || bpp === 0 || interlace !== 0) throw new Error(`screenshot PNG is not 8-bit RGB(A) non-interlaced (depth ${depth}, colour type ${kind})`);
  const raw = inflateSync(Buffer.concat(chunks)), stride = width * bpp;
  const cur = new Uint8Array(stride), prev = new Uint8Array(stride), rgba = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const row = y * (stride + 1), filter = raw[row]!;
    for (let x = 0; x < stride; x++) {
      const v = raw[row + 1 + x]!, a = x >= bpp ? cur[x - bpp]! : 0, b = prev[x]!, c = x >= bpp ? prev[x - bpp]! : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const pred = filter === 0 ? 0 : filter === 1 ? a : filter === 2 ? b : filter === 3 ? (a + b) >> 1 : pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      cur[x] = (v + pred) & 255;
    }
    for (let x = 0; x < width; x++) {
      for (let k = 0; k < 3; k++) rgba[(y * width + x) * 4 + k] = cur[x * bpp + k]!;
      rgba[(y * width + x) * 4 + 3] = bpp === 4 ? cur[x * bpp + 3]! : 255;
    }
    prev.set(cur);
  }
  return { width, height, rgba };
}
