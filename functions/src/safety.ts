import { logger } from 'firebase-functions';
import { onRequest } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import {
  FieldValue,
  TWILIO_ACCOUNT_SID,
  TWILIO_AUTH_TOKEN,
  TWILIO_FROM,
  Timestamp,
  db,
} from './lib';
import { pushToUser, sendSms } from './messaging';

/**
 * The dead-man's switch. Every minute, find check-ins whose timer ran out
 * without "I'm safe", flip them to `alerted` exactly once (transaction), and
 * text every trusted contact the last known location.
 */
export const checkInWatcher = onSchedule(
  { schedule: 'every 1 minutes', secrets: [TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM], timeoutSeconds: 120 },
  async () => {
    const due = await db
      .collection('checkIns')
      .where('status', '==', 'active')
      .where('endsAt', '<=', Timestamp.now())
      .limit(100)
      .get();

    for (const doc of due.docs) {
      const claimed = await db.runTransaction(async (tx) => {
        const fresh = await tx.get(doc.ref);
        if (fresh.data()?.status !== 'active') return false;
        tx.update(doc.ref, { status: 'alerted', alertedAt: FieldValue.serverTimestamp() });
        return true;
      });
      if (!claimed) continue;

      const c = doc.data();
      const uid = c.userId as string;
      try {
        const [userSnap, contactsSnap] = await Promise.all([
          db.doc(`users/${uid}`).get(),
          db.collection(`users/${uid}/contacts`).get(),
        ]);
        const name = userSnap.data()?.displayName ?? 'Your friend';
        const pos = c.lastPosition as { latitude: number; longitude: number } | null;
        const where = pos ? ` Last known location: https://maps.google.com/?q=${pos.latitude},${pos.longitude}` : '';
        const text = `${name} set a safety check-in on nite and hasn't marked themselves safe.${where} Please try reaching them.`;

        const results = await Promise.all(contactsSnap.docs.map((ct) => sendSms(ct.data().phone as string, text)));
        await pushToUser(uid, 'Your contacts were alerted', `We notified ${results.filter(Boolean).length} trusted contact(s) because your check-in ended.`, {}, 'safety');
        logger.info('check-in alerted', { checkIn: doc.id, contacts: contactsSnap.size, sent: results.filter(Boolean).length });
      } catch (err) {
        logger.error('check-in alert failed', { checkIn: doc.id, err });
      }
    }
  },
);

/**
 * Public, read-only view of a shared trip for the web tracker (hosting/trip.html).
 * The unguessable Firestore auto-id is the capability token; the owner id and
 * any other personal data are never returned. Expired or ended trips go dark.
 */
export const tripStatus = onRequest({ cors: true, maxInstances: 20 }, async (req, res) => {
  const id = String(req.query.id ?? '');
  if (!/^[A-Za-z0-9]{20}$/.test(id)) {
    res.status(400).json({ error: 'bad id' });
    return;
  }
  const snap = await db.doc(`trips/${id}`).get();
  const t = snap.data();
  if (!t || t.expiresAt.toMillis() < Date.now()) {
    res.status(404).json({ error: 'not found' });
    return;
  }
  res.set('Cache-Control', 'no-store');
  res.json({
    ownerName: String(t.ownerName).split(' ')[0],
    destinationName: t.destinationName,
    destination: t.destination,
    polyline: t.polyline,
    mode: t.mode,
    position: t.position,
    etaSeconds: t.etaSeconds,
    status: t.status,
    updatedAt: t.updatedAt?.toMillis?.() ?? null,
  });
});
