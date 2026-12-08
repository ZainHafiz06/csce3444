import { onDocumentCreated, onDocumentUpdated, onDocumentWritten } from 'firebase-functions/v2/firestore';
import { FieldValue, Timestamp, db } from './lib';
import { pushToUser } from './messaging';

/** Re-aggregate an event's live line from reports in the last 90 minutes. */
export const onLineReport = onDocumentWritten('events/{eventId}/lineReports/{uid}', async (event) => {
  const { eventId } = event.params;
  const since = Timestamp.fromMillis(Date.now() - 90 * 60_000);
  const snap = await db.collection(`events/${eventId}/lineReports`).where('updatedAt', '>=', since).get();

  if (snap.empty) {
    await db.doc(`events/${eventId}`).update({ reportCount: 0, waitMinutes: FieldValue.delete(), fullnessPct: FieldValue.delete() });
    return;
  }
  const waits = snap.docs.map((d) => d.data().waitMinutes as number).sort((a, b) => a - b);
  const fulls = snap.docs.map((d) => d.data().fullnessPct as number).sort((a, b) => a - b);
  const median = (xs: number[]) => xs[Math.floor(xs.length / 2)];

  await db.doc(`events/${eventId}`).update({
    waitMinutes: median(waits),
    fullnessPct: median(fulls),
    reportCount: snap.size,
    waitUpdatedAt: FieldValue.serverTimestamp(),
  });
});

/** Notify the host of a new stay request. */
export const onCrashRequestCreated = onDocumentCreated('crashRequests/{id}', async (event) => {
  const r = event.data?.data();
  if (!r) return;
  await pushToUser(r.hostId, 'New stay request', `${r.guestName} wants to stay at "${r.listingTitle}".`, { screen: 'Messages' });
});

/** On accept: take a spot (transactionally) and tell the guest. On decline: tell the guest. */
export const onCrashRequestUpdated = onDocumentUpdated('crashRequests/{id}', async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!before || !after || before.status === after.status) return;

  if (after.status === 'accepted' && before.status === 'pending') {
    const ref = db.doc(`crashListings/${after.listingId}`);
    const ok = await db.runTransaction(async (tx) => {
      const l = await tx.get(ref);
      const left = l.data()?.spotsRemaining ?? 0;
      if (left <= 0) return false;
      tx.update(ref, { spotsRemaining: left - 1, available: left - 1 > 0 });
      return true;
    });
    if (!ok) {
      await event.data!.after.ref.update({ status: 'declined', note: 'listing full' });
      await pushToUser(after.guestId, 'Stay unavailable', `"${after.listingTitle}" just filled up.`, { screen: 'Messages' });
      return;
    }
    await pushToUser(after.guestId, 'Stay accepted 🎉', `${after.hostName} accepted your request for "${after.listingTitle}". Open Messages for the address.`, { screen: 'Messages' });
  } else if (after.status === 'declined') {
    await pushToUser(after.guestId, 'Request declined', `Your request for "${after.listingTitle}" wasn't accepted.`, { screen: 'Messages' });
  }
});

/** Tell the poster someone replied to their lost & found report. */
export const onFinderClaim = onDocumentCreated('finderClaims/{id}', async (event) => {
  const c = event.data?.data();
  if (!c) return;
  await pushToUser(c.reporterId, 'Reply on your lost & found post', `${c.claimantName} replied about "${c.itemTitle}".`, { screen: 'Messages' });
});

/**
 * Community moderation: when three different people report the same Ghost post
 * or Finder item it is hidden automatically, pending staff review.
 */
export const onReport = onDocumentCreated('reports/{id}', async (event) => {
  const r = event.data?.data();
  if (!r) return;
  const col = r.kind === 'ghost' ? 'ghostPosts' : r.kind === 'finder' ? 'finderItems' : r.kind === 'reel' ? 'reels' : 'crashListings';
  const same = await db.collection('reports').where('targetId', '==', r.targetId).get();
  const reporters = new Set(same.docs.map((d) => d.data().reporterId));
  if (reporters.size >= 3) {
    await db.doc(`${col}/${r.targetId}`).update(col === 'crashListings' ? { available: false, flagged: true } : col === 'reels' ? { hidden: true } : { hidden: true, expiresAt: Timestamp.fromMillis(0) });
  }
});
