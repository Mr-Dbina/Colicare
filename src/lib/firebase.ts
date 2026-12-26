import { getApp } from '@react-native-firebase/app';
import {
  GoogleAuthProvider,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithCredential,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from '@react-native-firebase/auth';
import {
  clearPersistence,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  setDoc,
  terminate,
  waitForPendingWrites,
  type Firestore,
} from '@react-native-firebase/firestore';

import './config';
import { paths } from './paths';

const app = getApp();

export const auth = getAuth(app);
export const db = getFirestore(app);

// Emulator support is dev-only so a release build can never point at localhost.
const useEmulators = __DEV__ && process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS === 'true';
const emulatorHost = process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST?.trim() || '127.0.0.1';
if (useEmulators) {
  connectAuthEmulator(auth, `http://${emulatorHost}:9099`, { disableWarnings: true });
  connectFirestoreEmulator(db, emulatorHost, 8085);
}

export async function signInWithGoogleIdToken(idToken: string): Promise<void> {
  await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  await signInWithEmailAndPassword(auth, email, password);
}

// The auth listener fires before updateProfile saves the name, so the first profile takes it from here.
let registeredName: string | undefined;

export async function registerWithEmail(name: string, email: string, password: string): Promise<void> {
  registeredName = name;
  const { user } = await createUserWithEmailAndPassword(auth, email, password).catch((error: unknown) => {
    registeredName = undefined;
    throw error;
  });
  try {
    await updateProfile(user, { displayName: name });
  } catch {
    // The account exists and is signed in, so a failed name must not be reported as a failed sign-up.
  }
}

export function watchUser(onChange: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, onChange);
}

export type Profile = {
  uid: string;
  displayName: string;
  email: string;
  preferredUnit: 'kg' | 'lb';
  remindersEnabled: boolean;
};

// Reads users/{uid}, or creates it on the first sign-in.
export async function loadProfile(user: User): Promise<Profile> {
  const ref = doc(db, paths.user(user.uid));
  const saved = await getDoc(ref);
  if (saved.exists()) return saved.data() as Profile;

  const email = (user.email ?? '').toLowerCase();
  const name = (registeredName ?? user.displayName ?? '').trim() || email.split('@')[0];
  const profile: Profile = {
    uid: user.uid,
    displayName: name.slice(0, 80),
    email,
    preferredUnit: 'kg',
    remindersEnabled: true,
  };
  await setDoc(ref, { ...profile, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
  return profile;
}

const SYNC_WAIT_MS = 3000;

// True when changes are still waiting after 3 s, or when Firestore cannot tell.
export async function hasUnsyncedWrites(): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => resolve(true), SYNC_WAIT_MS);
  });
  const synced = waitForPendingWrites(db).then(
    () => false,
    () => true,
  );
  try {
    return await Promise.race([synced, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

// Clears the cache before signing out: listeners stop without permission errors, and a failed
// cleanup leaves the user signed in to retry instead of leaving records on the phone.
export async function signOutAndClear(): Promise<void> {
  await terminate(db);
  // terminate forgets the emulator, and the next read would go to the live project.
  if (useEmulators) connectFirestoreEmulator(db, emulatorHost, 8085);
  await clearPersistence(db);
  await signOut(auth);
  registeredName = undefined;
}

// Features import Firestore from here, never from the package.
export {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from '@react-native-firebase/firestore';
export type { Auth, Firestore, User };
