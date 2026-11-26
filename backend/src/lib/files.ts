import { hmac, safeEqual } from './util.js';
import { clock } from './dates.js';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/** Accepted upload types, detected from the file's first bytes (the declared type is not trusted). */
export function sniffMime(buf: Buffer): 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf' | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length >= 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  if (buf.length >= 5 && buf.toString('latin1', 0, 5) === '%PDF-') return 'application/pdf';
  return null;
}

/**
 * Short-lived signed links to uploaded files (the bytes live in the `UploadBlob`
 * table), so `<img src>` works in the browser and in Flutter without the bearer token.
 */
export class FileStore {
  constructor(
    private readonly secret: string,
    private readonly publicUrl: string,
  ) {}

  /** URLs stay identical within an hour (cache friendly) and expire 6–7 hours later. */
  url(uploadId: string): string {
    const hour = 3_600_000;
    const exp = Math.ceil(clock.now().getTime() / hour) * hour + 6 * hour;
    return `${this.publicUrl}/files/${uploadId}?exp=${exp}&sig=${hmac(this.secret, `file:${uploadId}:${exp}`)}`;
  }

  verify(uploadId: string, exp: number, sig: string): boolean {
    return exp > clock.now().getTime() && safeEqual(hmac(this.secret, `file:${uploadId}:${exp}`), sig);
  }
}
