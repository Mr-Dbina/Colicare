import { getApp } from '@react-native-firebase/app';
import {
  GoogleAuthProvider,
  connectAuthEmulator,
  getAuth,
  type Auth,
} from '@react-native-firebase/auth';
import { connectFirestoreEmulator, getFirestore, type Firestore } from '@react-native-firebase/firestore';

import './config';

const app = getApp();

export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();

// Emulator support is dev-only so a release build can never point at localhost.
if (__DEV__ && process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS === 'true') {
  const host = process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST?.trim() || '127.0.0.1';
  connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, host, 8085);
}

export type { Auth, Firestore };
