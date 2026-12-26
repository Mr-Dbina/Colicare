import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { showDialog } from '@/components/DialogHost';
import { copy } from '@/lib/copy';
import { hasUnsyncedWrites, loadProfile, signOutAndClear, watchUser, type Profile, type User } from '@/lib/firebase';

import { saveProfile, type ProfileChanges } from './profile';

// Firestore can reject the first read for a moment after sign-in, until it has the new token.
const PROFILE_RETRY_MS = [300, 700];

type AuthState = {
  // undefined until Firebase restores the saved session.
  user: User | null | undefined;
  profile: Profile | undefined;
  profileFailed: boolean;
  retryProfile: () => void;
  updateProfile: (changes: ProfileChanges) => void;
  signingOut: boolean;
  // Shown on the login screen after a sign-out the user did not ask for.
  notice: string | undefined;
  signOut: (notice?: string) => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

function confirmDataLoss(): Promise<boolean> {
  const { title, body, confirm } = copy.auth.signOut;
  return new Promise((resolve) =>
    showDialog({ title, body, confirm, onConfirm: () => resolve(true), onCancel: () => resolve(false) }),
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>();
  const [result, setResult] = useState<{ uid: string; profile?: Profile }>();
  const [attempt, setAttempt] = useState(0);
  const [signingOut, setSigningOut] = useState(false);
  const [notice, setNotice] = useState<string>();

  useEffect(
    () =>
      watchUser((next) => {
        setUser(next);
        if (next) setNotice(undefined);
      }),
    [],
  );

  // Stops while signing out: a read during cleanup would reopen Firestore and block clearing its cache.
  useEffect(() => {
    if (!user || signingOut) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function load(current: User, tries: number) {
      try {
        const profile = await loadProfile(current);
        if (active) setResult({ uid: current.uid, profile });
      } catch {
        if (!active) return;
        const wait = PROFILE_RETRY_MS[tries];
        if (wait === undefined) setResult({ uid: current.uid });
        else timer = setTimeout(() => void load(current, tries + 1), wait);
      }
    }

    void load(user, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [user, attempt, signingOut]);

  async function signOut(reason?: string) {
    if (signingOut) return;
    setSigningOut(true);
    try {
      if ((await hasUnsyncedWrites()) && !(await confirmDataLoss())) return;
      await signOutAndClear();
      // The listener reports this a moment later, and a profile read before then is denied.
      setUser(null);
      setNotice(reason);
    } finally {
      setSigningOut(false);
    }
  }

  // Shows the change at once. Offline, the save settles only after reconnecting.
  function updateProfile(changes: ProfileChanges) {
    // A write during cleanup would reopen Firestore and block clearing its cache.
    if (!user || signingOut) return;
    const { uid } = user;
    setResult((saved) =>
      saved?.uid === uid && saved.profile ? { uid, profile: { ...saved.profile, ...changes } } : saved,
    );
    saveProfile(uid, changes).catch(() => {
      showDialog({ title: copy.settings.notSaved, body: copy.errors.saveFailed });
      // Reads the saved profile again, which drops the refused change.
      setAttempt((count) => count + 1);
    });
  }

  // A result for another account is never shown.
  const current = user && result?.uid === user.uid ? result : undefined;

  return (
    <AuthContext
      value={{
        user,
        profile: current?.profile,
        profileFailed: current !== undefined && !current.profile,
        retryProfile: () => {
          setResult(undefined);
          setAttempt((count) => count + 1);
        },
        updateProfile,
        signingOut,
        notice,
        signOut,
      }}
    >
      {children}
    </AuthContext>
  );
}

export function useAuth(): AuthState {
  const state = useContext(AuthContext);
  if (!state) throw new Error('useAuth needs AuthProvider above it.');
  return state;
}
