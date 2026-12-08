/**
 * All client configuration comes from EXPO_PUBLIC_* variables (inlined at
 * build time). Only public identifiers belong here — never secrets. Server
 * secrets (Google Routes key, Resend, Twilio) live in Cloud Functions.
 */
function required(name: string, value: string | undefined): string {
  if (!value) {
    // Fail loudly in dev; in production a missing key means a bad build.
    console.warn(`[nite] Missing env var ${name}`);
    return '';
  }
  return value;
}

export const ENV = {
  firebase: {
    apiKey: required('EXPO_PUBLIC_FIREBASE_API_KEY', process.env.EXPO_PUBLIC_FIREBASE_API_KEY),
    authDomain: required('EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN', process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN),
    projectId: required('EXPO_PUBLIC_FIREBASE_PROJECT_ID', process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID),
    storageBucket: required('EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET', process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET),
    messagingSenderId: required('EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID', process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID),
    appId: required('EXPO_PUBLIC_FIREBASE_APP_ID', process.env.EXPO_PUBLIC_FIREBASE_APP_ID),
  },
  /** Public OAuth client ids for SSO (not secrets). Empty = that provider is hidden/disabled. */
  sso: {
    googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '',
    googleIosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '',
    discordClientId: process.env.EXPO_PUBLIC_DISCORD_CLIENT_ID ?? '',
  },
  /** Public base for trip-share links (Firebase Hosting). */
  shareBase: process.env.EXPO_PUBLIC_SHARE_BASE ?? `https://${process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID}.web.app`,
  functionsRegion: process.env.EXPO_PUBLIC_FUNCTIONS_REGION ?? 'us-central1',
  /** Point at the local emulator suite when set, e.g. "192.168.1.20". */
  emulatorHost: process.env.EXPO_PUBLIC_EMULATOR_HOST,
  /** Default map centre when location is unavailable (UT Dallas). */
  defaultCenter: { latitude: 32.9857, longitude: -96.7502 },
  termsUrl: process.env.EXPO_PUBLIC_TERMS_URL ?? 'https://nite.app/terms',
  privacyUrl: process.env.EXPO_PUBLIC_PRIVACY_URL ?? 'https://nite.app/privacy',
  supportEmail: process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? 'support@nite.app',
  /** Campus police / escort numbers; 911 is always shown first. */
  campusPolice: process.env.EXPO_PUBLIC_CAMPUS_POLICE_PHONE ?? '9728832222',
  campusEscort: process.env.EXPO_PUBLIC_CAMPUS_ESCORT_PHONE ?? '9728832222',
};
