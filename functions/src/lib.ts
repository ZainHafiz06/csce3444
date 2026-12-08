import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { CallableRequest, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';

if (getApps().length === 0) initializeApp();

export const db = getFirestore();
export const adminAuth = getAuth();
export { FieldValue, Timestamp, HttpsError };

/** Server secrets (set with `firebase functions:secrets:set NAME`). */
export const GOOGLE_MAPS_SERVER_KEY = defineSecret('GOOGLE_MAPS_SERVER_KEY');
export const DISCORD_CLIENT_SECRET = defineSecret('DISCORD_CLIENT_SECRET');
export const TWILIO_ACCOUNT_SID = defineSecret('TWILIO_ACCOUNT_SID');
export const TWILIO_AUTH_TOKEN = defineSecret('TWILIO_AUTH_TOKEN');
export const TWILIO_FROM = defineSecret('TWILIO_FROM');

/** Throws unless the caller is signed in. Returns their uid. */
export function requireAuth(req: CallableRequest<unknown>): string {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Sign in required.');
  return req.auth.uid;
}

/** Same, but also requires a verified email (all shared-content features). */
export function requireVerified(req: CallableRequest<unknown>): string {
  const uid = requireAuth(req);
  if (!req.auth?.token.email_verified) throw new HttpsError('permission-denied', 'Verify your email first.');
  return uid;
}

/**
 * Fixed-window rate limit per user+bucket, stored in Firestore so it holds
 * across function instances. Documents are removed by a TTL policy on `expiresAt`.
 */
export async function rateLimit(uid: string, bucket: string, max: number, windowSeconds: number) {
  const window = Math.floor(Date.now() / 1000 / windowSeconds);
  const ref = db.doc(`rateLimits/${uid}_${bucket}_${window}`);
  const count = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const n = (snap.data()?.count ?? 0) + 1;
    tx.set(ref, { count: n, expiresAt: Timestamp.fromMillis((window + 2) * windowSeconds * 1000) });
    return n;
  });
  if (count > max) throw new HttpsError('resource-exhausted', 'Too many requests. Try again shortly.');
}

export function assertLatLng(v: any, name: string): { latitude: number; longitude: number } {
  const lat = v?.latitude;
  const lng = v?.longitude;
  if (typeof lat !== 'number' || typeof lng !== 'number' || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    throw new HttpsError('invalid-argument', `${name} must be a valid coordinate.`);
  }
  return { latitude: lat, longitude: lng };
}
