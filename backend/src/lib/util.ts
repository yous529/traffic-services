import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

/* ---------------- crypto ---------------- */

export const sha256Hex = (data: Buffer | string) => createHash('sha256').update(data).digest('hex');

export const hmac = (secret: string, data: string, length = 22) =>
  createHmac('sha256', secret).update(data).digest('base64url').slice(0, length);

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

export const randomToken = (bytes = 32) => randomBytes(bytes).toString('base64url');

export const randomDigits = (n: number) => Array.from({ length: n }, () => randomInt(0, 10)).join('');

/* ---------------- licence QR ---------------- */

/**
 * Licence QR payload: `LYTRF|<licenceNo>|<nationalId>|<issueDate>|<signature>`.
 * The signature is an HMAC over the first four fields with a server-only key,
 * so a code edited by hand (or made up) fails verification («رمز مزوّر»).
 * Verification happens on the server (POST /officer/lookup/qr).
 */
export function qrPayload(secret: string, licenseNo: string, nationalId: string, issueIso: string): string {
  const body = `LYTRF|${licenseNo}|${nationalId}|${issueIso}`;
  return `${body}|${hmac(secret, body, 16)}`;
}

/** Returns the licence number when the payload is well-formed and correctly signed, else null. */
export function verifyQr(secret: string, payload: string): string | null {
  const parts = payload.trim().split('|');
  if (parts.length !== 5 || parts[0] !== 'LYTRF') return null;
  const body = parts.slice(0, 4).join('|');
  return safeEqual(hmac(secret, body, 16), parts[4] ?? '') ? (parts[1] ?? null) : null;
}

/* ---------------- geo ---------------- */

/** Great-circle distance in kilometres (haversine). */
export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const round1 = (n: number) => Math.round(n * 10) / 10;

/** Coordinates as a label when no address service is available (open question in DESIGN.md). */
export const coordsLabel = (lat: number, lng: number) => `${lat.toFixed(5)}, ${lng.toFixed(5)}`;

/* ---------------- names ---------------- */

export interface PersonName {
  first: string;
  father: string;
  grandfather: string;
  family: string;
}

export const joinName = (n: PersonName) => [n.first, n.father, n.grandfather, n.family].join(' ');

/** Collapses whitespace so «محمد  علي» and «محمد علي» match. */
export const normalizeSpaces = (s: string) => s.trim().replace(/\s+/g, ' ');

export const nameOfCitizen = (c: { firstName: string; fatherName: string; grandfatherName: string; familyName: string }): PersonName => ({
  first: c.firstName,
  father: c.fatherName,
  grandfather: c.grandfatherName,
  family: c.familyName,
});

export function asPersonName(value: unknown): PersonName {
  const v = (value ?? {}) as Partial<PersonName>;
  return { first: v.first ?? '', father: v.father ?? '', grandfather: v.grandfather ?? '', family: v.family ?? '' };
}

/** Gender is derived from the national number, never entered (spec §0.8). */
export const genderOf = (nationalId: string): 'MALE' | 'FEMALE' => (nationalId.startsWith('2') ? 'FEMALE' : 'MALE');

/** Money columns are NUMERIC(12,3); the wire carries numbers. */
export const money = (d: { toString(): string } | number) => Number(d.toString());
