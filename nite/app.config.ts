import { ExpoConfig, ConfigContext } from 'expo/config';

/**
 * Extends app.json with production-only values read from the environment
 * (EAS secrets / .env). Nothing secret lives in the repo.
 */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  name: 'nite',
  slug: 'nite',
  ios: {
    ...config.ios,
    bundleIdentifier: process.env.NITE_IOS_BUNDLE_ID ?? 'com.nite.app',
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    ...config.android,
    package: process.env.NITE_ANDROID_PACKAGE ?? 'com.nite.app',
  },
  plugins: [
    ...(config.plugins ?? []),
    [
      'react-native-maps',
      {
        iosGoogleMapsApiKey: process.env.GOOGLE_MAPS_IOS_API_KEY,
        androidGoogleMapsApiKey: process.env.GOOGLE_MAPS_ANDROID_API_KEY,
      },
    ],
    ...(process.env.GOOGLE_IOS_URL_SCHEME
      ? [['@react-native-google-signin/google-signin', { iosUrlScheme: process.env.GOOGLE_IOS_URL_SCHEME }] as [string, object]]
      : []),
    'expo-web-browser',
    'expo-video',
    [
      'expo-image-picker',
      {
        photosPermission: 'nite uses your videos so you can post reels about events.',
        cameraPermission: 'nite uses the camera so you can film reels about events.',
        microphonePermission: 'nite uses the microphone to record sound in your reels.',
      },
    ],
    [
      'expo-notifications',
      { color: '#7F3FBF' },
    ],
  ],
  extra: {
    ...config.extra,
    eas: { projectId: process.env.EAS_PROJECT_ID ?? 'b0e350db-755e-486f-bf8d-c0e6b04eee7c' },
  },
});
