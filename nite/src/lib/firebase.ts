import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  connectAuthEmulator,
  getAuth,
  initializeAuth,
  // @ts-expect-error — exported by the React Native build but missing from the web typings.
  getReactNativePersistence,
} from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';
import { connectStorageEmulator, getStorage } from 'firebase/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { ENV } from '../config/env';

const isNew = getApps().length === 0;
export const app = isNew ? initializeApp(ENV.firebase) : getApp();

function makeAuth(): Auth {
  if (!isNew) return getAuth(app);
  if (Platform.OS === 'web') return getAuth(app);
  return initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
}

export const auth = makeAuth();
export const db = getFirestore(app);
export const storage = getStorage(app);
export const functions = getFunctions(app, ENV.functionsRegion);

if (isNew && __DEV__ && ENV.emulatorHost) {
  connectAuthEmulator(auth, `http://${ENV.emulatorHost}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, ENV.emulatorHost, 8080);
  connectFunctionsEmulator(functions, ENV.emulatorHost, 5001);
  connectStorageEmulator(storage, ENV.emulatorHost, 9199);
}
