import { logger } from 'firebase-functions';
import { db, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM } from './lib';

/** Expo push to every device token stored for a user. Silent no-op if none. */
export async function pushToUser(uid: string, title: string, body: string, data: Record<string, unknown> = {}, channelId = 'default') {
  const snap = await db.doc(`users/${uid}/private/push`).get();
  const token = snap.data()?.token as string | undefined;
  if (!token) return;
  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ to: token, title, body, data, channelId, sound: 'default', priority: 'high' }),
  });
  if (!res.ok) logger.warn('expo push failed', { uid, status: res.status });
}

/** SMS via Twilio's REST API. Returns false (and logs) when not configured or on error. */
export async function sendSms(to: string, body: string): Promise<boolean> {
  const sid = TWILIO_ACCOUNT_SID.value();
  const token = TWILIO_AUTH_TOKEN.value();
  const from = TWILIO_FROM.value();
  const unset = (v: string) => !v || v === 'unset';
  if (unset(sid) || unset(token) || unset(from)) {
    logger.warn('Twilio not configured; SMS skipped');
    return false;
  }
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ To: to, From: from, Body: body }).toString(),
  });
  if (!res.ok) logger.error('twilio failed', { status: res.status, body: await res.text() });
  return res.ok;
}
