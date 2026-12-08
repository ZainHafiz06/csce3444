import { GoogleAuthProvider, signInWithCredential, signInWithCustomToken, UserCredential } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { call } from '../lib/api';
import { ENV } from '../config/env';

/** Raised when the person closes the provider sheet — not an error worth showing. */
export class SsoCancelled extends Error {}

export const googleEnabled = !!ENV.sso.googleWebClientId;
export const discordEnabled = !!ENV.sso.discordClientId;

/**
 * Google: native account picker -> Google ID token -> Firebase credential.
 * The native module is required lazily so the app still launches in builds that don't include it.
 */
export async function googleCredentialSignIn(): Promise<UserCredential> {
  if (!googleEnabled) throw new Error('Google sign-in is not set up yet.');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { GoogleSignin, isSuccessResponse } = require('@react-native-google-signin/google-signin');
  GoogleSignin.configure({
    webClientId: ENV.sso.googleWebClientId,
    iosClientId: ENV.sso.googleIosClientId || undefined,
  });
  await GoogleSignin.hasPlayServices();
  const res = await GoogleSignin.signIn();
  if (!isSuccessResponse(res)) throw new SsoCancelled();
  const idToken: string | null = res.data.idToken;
  if (!idToken) throw new Error('Google did not return a sign-in token.');
  return signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
}

/**
 * Discord: OAuth code flow with PKCE in the system browser, then the discordSignIn
 * Cloud Function (which holds the client secret) swaps the code for a Firebase custom token.
 */
export async function discordCustomTokenSignIn(): Promise<UserCredential> {
  if (!discordEnabled) throw new Error('Discord sign-in is not set up yet.');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const AuthSession = require('expo-auth-session') as typeof import('expo-auth-session');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const WebBrowser = require('expo-web-browser') as typeof import('expo-web-browser');
  WebBrowser.maybeCompleteAuthSession();

  const redirectUri = AuthSession.makeRedirectUri({ scheme: 'nite', path: 'auth/discord' });
  const request = new AuthSession.AuthRequest({
    clientId: ENV.sso.discordClientId,
    scopes: ['identify', 'email'],
    redirectUri,
    responseType: AuthSession.ResponseType.Code,
    usePKCE: true,
  });
  const discovery = {
    authorizationEndpoint: 'https://discord.com/oauth2/authorize',
    tokenEndpoint: 'https://discord.com/api/oauth2/token',
  };
  const result = await request.promptAsync(discovery);
  if (result.type !== 'success') throw new SsoCancelled();
  const code = result.params.code;
  if (!code || !request.codeVerifier) throw new Error('Discord did not return a sign-in code.');

  const { token } = await call<{ code: string; redirectUri: string; codeVerifier: string }, { token: string }>('discordSignIn', {
    code,
    redirectUri,
    codeVerifier: request.codeVerifier,
  });
  return signInWithCustomToken(auth, token);
}
