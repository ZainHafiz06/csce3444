import { onCall } from 'firebase-functions/v2/https';
import { onDocumentCreated, onDocumentDeleted, onDocumentWritten } from 'firebase-functions/v2/firestore';
import { HttpsError, Timestamp, adminAuth, db, rateLimit, requireVerified } from './lib';
import { pushToUser } from './messaging';

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
const MAX_UPCOMING_PER_HOST = 15;

/**
 * Host invites someone by email. The reply is the same whether or not the address
 * belongs to a nite account, so this can't be used to probe who has one. The client
 * also offers the share sheet for people who aren't on nite yet.
 */
export const inviteGuest = onCall(async (req) => {
  const uid = requireVerified(req);
  await rateLimit(uid, 'invite', 30, 3600);

  const eventId = String(req.data?.eventId ?? '');
  const email = String(req.data?.email ?? '').trim().toLowerCase();
  if (!eventId || !EMAIL.test(email)) throw new HttpsError('invalid-argument', 'Enter a valid email address.');

  const ev = await db.doc(`events/${eventId}`).get();
  if (!ev.exists || ev.data()?.hostId !== uid) throw new HttpsError('permission-denied', 'You can only invite people to your own events.');
  const event = ev.data()!;
  if ((event.startsAt as Timestamp).toMillis() < Date.now() - 6 * 3600_000) {
    throw new HttpsError('failed-precondition', 'That event has already happened.');
  }

  let guestUid: string | null = null;
  try {
    guestUid = (await adminAuth.getUserByEmail(email)).uid;
  } catch {
    guestUid = null; // not on nite yet
  }

  if (guestUid && guestUid !== uid) {
    const ref = db.doc(`rsvps/${eventId}_${guestUid}`);
    const created = await db.runTransaction(async (tx) => {
      if ((await tx.get(ref)).exists) return false;
      tx.set(ref, {
        eventId,
        hostId: uid,
        userId: guestUid,
        userName: email, // visible to the host only; the guest replaces it with their name when they reply
        eventTitle: event.title,
        startsAt: event.startsAt,
        status: 'invited',
        createdAt: Timestamp.now(),
      });
      return true;
    });
    if (created) {
      await pushToUser(guestUid, `${event.host} invited you`, `${event.title} — open nite to reply.`, { screen: 'Invites' });
    }
  }
  return { ok: true };
});

/** Keeps each host to a sane number of upcoming events (rules can't count). */
export const onEventCreated = onDocumentCreated('events/{eventId}', async (event) => {
  const data = event.data?.data();
  if (!data?.hostId) return;
  const snap = await db
    .collection('events')
    .where('hostId', '==', data.hostId)
    .where('startsAt', '>=', Timestamp.fromMillis(Date.now() - 6 * 3600_000))
    .count()
    .get();
  if (snap.data().count > MAX_UPCOMING_PER_HOST) {
    await event.data!.ref.delete();
    await pushToUser(data.hostId, 'Too many upcoming events', `Delete one before adding "${data.title}".`);
  }
});

/** When an event is deleted, remove its line reports and RSVPs and tell guests who said yes. */
export const onEventDeleted = onDocumentDeleted('events/{eventId}', async (event) => {
  const { eventId } = event.params;
  const title = event.data?.data()?.title as string | undefined;
  const rsvps = await db.collection('rsvps').where('eventId', '==', eventId).get();
  await Promise.all(
    rsvps.docs.map(async (d) => {
      const r = d.data();
      if (title && (r.status === 'going' || r.status === 'maybe')) {
        await pushToUser(r.userId, 'Event cancelled', `"${title}" was cancelled by the host.`);
      }
      await d.ref.delete();
    }),
  );
  await db.recursiveDelete(db.collection(`events/${eventId}/lineReports`));
});

/** Tell the host when someone says they're going. */
export const onRsvpWritten = onDocumentWritten('rsvps/{id}', async (event) => {
  const after = event.data?.after.data();
  const before = event.data?.before.data();
  if (!after || after.status !== 'going' || before?.status === 'going') return;
  if (after.userId === after.hostId) return;
  const name = after.userName && !String(after.userName).includes('@') ? after.userName : 'Someone';
  await pushToUser(after.hostId, `${name} is going`, after.eventTitle, { screen: 'Guests' });
});
