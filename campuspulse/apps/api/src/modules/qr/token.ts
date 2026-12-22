import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import QRCode from 'qrcode';
import { z } from 'zod';

const UuidSchema = z.string().uuid();

/**
 * Generates an opaque 32-byte random token encoded as base64url.
 * Only its SHA-256 hash should ever be stored in the database.
 */
export function generatePassToken(): string {
  return randomBytes(32).toString('base64url');
}

/**
 * Computes the SHA-256 hex digest of a raw pickup pass token.
 */
export function hashPassToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

function computePayloadHmac(
  passId: string,
  eventId: string,
  qrSecret: string,
): string {
  return createHmac('sha256', qrSecret)
    .update(`${passId}${eventId}`)
    .digest('base64url');
}

/**
 * Creates the opaque signed QR payload:
 *   `${passId}.${HMAC-SHA256(passId + eventId, QR_SECRET)}`
 * Contains zero personal data or payment info.
 */
export function signQrPayload(
  passId: string,
  eventId: string,
  qrSecret: string,
): string {
  const sig = computePayloadHmac(passId, eventId, qrSecret);
  return `${passId}.${sig}`;
}

export type VerifyQrPayloadResult =
  | { valid: true; passId: string }
  | { valid: false; reason: 'INVALID_FORMAT' | 'INVALID_SIGNATURE' };

/**
 * Extracts the UUID passId prefix from `<passId>.<signature>` without
 * trusting or verifying the signature. Always follow with verifyQrPayload.
 */
export function extractPassIdFromQrPayload(qrPayload: string): string | null {
  const trimmed = qrPayload.trim();
  const dotIndex = trimmed.indexOf('.');
  if (dotIndex <= 0 || dotIndex !== trimmed.lastIndexOf('.')) {
    return null;
  }
  const passId = trimmed.slice(0, dotIndex);
  return UuidSchema.safeParse(passId).success ? passId : null;
}

/**
 * Constant-time verification of a signed QR pass payload against an event ID
 * and QR_SECRET.
 */
export function verifyQrPayload(
  qrPayload: string,
  eventId: string,
  qrSecret: string,
): VerifyQrPayloadResult {
  const trimmed = qrPayload.trim();
  const dotIndex = trimmed.indexOf('.');
  if (dotIndex <= 0 || dotIndex !== trimmed.lastIndexOf('.')) {
    return { valid: false, reason: 'INVALID_FORMAT' };
  }

  const passId = trimmed.slice(0, dotIndex);
  const providedSig = trimmed.slice(dotIndex + 1);

  if (!UuidSchema.safeParse(passId).success || providedSig.length === 0) {
    return { valid: false, reason: 'INVALID_FORMAT' };
  }

  const expectedSig = computePayloadHmac(passId, eventId, qrSecret);
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return { valid: false, reason: 'INVALID_SIGNATURE' };
  }

  return { valid: true, passId };
}

/**
 * Renders the opaque signed QR payload into a PNG data URL using qrcode.
 */
export async function generateQrDataUrl(qrPayload: string): Promise<string> {
  return QRCode.toDataURL(qrPayload, {
    margin: 2,
    width: 280,
    errorCorrectionLevel: 'M',
  });
}
