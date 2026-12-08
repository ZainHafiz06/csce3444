import { onCall } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions';
import { DISCORD_CLIENT_SECRET, FieldValue, HttpsError, adminAuth, db, rateLimit } from './lib';

type DiscordUser = { id: string; username: string; global_name?: string | null; avatar?: string | null; email?: string | null; verified?: boolean };

/**
 * Discord sign-in. The app does the OAuth (PKCE) dance and sends us the one-time code;
 * we exchange it using the client secret (which never ships in the app), read the
 * Discord profile, and hand back a Firebase custom token.
 *
 * Only Discord accounts with a verified email are accepted, and we never merge into an
 * existing account that has the same email under another sign-in method.
 */
export const discordSignIn = onCall({ secrets: [DISCORD_CLIENT_SECRET] }, async (req) => {
  const clientId = process.env.DISCORD_CLIENT_ID;
  if (!clientId) throw new HttpsError('failed-precondition', 'Discord sign-in is not configured.');

  const ip = (req.rawRequest?.ip ?? 'unknown').replace(/[^a-zA-Z0-9]/g, '_');
  await rateLimit(`ip_${ip}`, 'discord', 20, 600);

  const code = String(req.data?.code ?? '');
  const redirectUri = String(req.data?.redirectUri ?? '');
  const codeVerifier = String(req.data?.codeVerifier ?? '');
  if (!code || !redirectUri || !codeVerifier) throw new HttpsError('invalid-argument', 'Missing sign-in details.');

  const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: DISCORD_CLIENT_SECRET.value(),
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      code_verifier: codeVerifier,
    }).toString(),
  });
  if (!tokenRes.ok) {
    logger.warn('discord token exchange failed', { status: tokenRes.status, body: await tokenRes.text() });
    throw new HttpsError('unauthenticated', 'Discord sign-in failed. Try again.');
  }
  const { access_token } = (await tokenRes.json()) as { access_token: string };

  const meRes = await fetch('https://discord.com/api/users/@me', { headers: { Authorization: `Bearer ${access_token}` } });
  if (!meRes.ok) throw new HttpsError('unauthenticated', 'Could not read your Discord profile.');
  const me = (await meRes.json()) as DiscordUser;

  const email = me.email?.trim().toLowerCase();
  if (!email || !me.verified) {
    throw new HttpsError('failed-precondition', 'Your Discord account needs a verified email address.');
  }

  const uid = `discord_${me.id}`;
  const displayName = (me.global_name || me.username || 'nite user').slice(0, 60);
  const photoURL = me.avatar ? `https://cdn.discordapp.com/avatars/${me.id}/${me.avatar}.png` : undefined;

  try {
    await adminAuth.getUser(uid);
  } catch {
    // First time with Discord: refuse if the email already belongs to a different account.
    const other = await adminAuth.getUserByEmail(email).then((u) => u, () => null);
    if (other) {
      throw new HttpsError('already-exists', 'An account with this email already exists. Sign in with the method you used before.');
    }
    await adminAuth.createUser({ uid, email, emailVerified: true, displayName, photoURL });
  }

  const profile = db.doc(`users/${uid}`);
  if (!(await profile.get()).exists) {
    await profile.set({ displayName, email, university: null, createdAt: FieldValue.serverTimestamp() });
  }

  return { token: await adminAuth.createCustomToken(uid) };
});
