import { onCall } from 'firebase-functions/v2/https';
import { db, requireAuth } from './lib';

/** Removes everything a user created, before the client deletes the auth record. */
export const deleteAccountData = onCall({ timeoutSeconds: 120 }, async (req) => {
  const uid = requireAuth(req);

  const removeWhere = async (collection: string, field: string) => {
    const snap = await db.collection(collection).where(field, '==', uid).get();
    await Promise.all(snap.docs.map((d) => db.recursiveDelete(d.ref)));
  };

  await Promise.all([
    removeWhere('ghostPosts', 'authorId'),
    removeWhere('finderItems', 'reporterId'),
    removeWhere('finderClaims', 'claimantId'),
    removeWhere('finderClaims', 'reporterId'),
    removeWhere('crashListings', 'hostId'),
    removeWhere('crashRequests', 'guestId'),
    removeWhere('crashRequests', 'hostId'),
    removeWhere('checkIns', 'userId'),
    removeWhere('trips', 'ownerId'),
    removeWhere('reports', 'reporterId'),
    removeWhere('events', 'hostId'),
    removeWhere('rsvps', 'userId'),
    removeWhere('rsvps', 'hostId'),
    removeWhere('reels', 'hostId'),
  ]);

  await db.recursiveDelete(db.doc(`users/${uid}`)); // profile, contacts, venues, push token
  return { ok: true };
});
