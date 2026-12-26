import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { useAuth } from '@/features/auth/AuthProvider';
import type { Pet } from '@/features/pets/petSchema';
import { watchMyPets } from '@/features/pets/pets';
import { toAppError } from '@/lib/errors';

import { newestFirst, type RecordsByPet } from './selectors';
import { watchSub } from './store';
import type { PetRecords } from './types';

type DataState = {
  // Newest first. undefined until the first answer from the cache or the server.
  pets: Pet[] | undefined;
  // A dog is missing here until all of its lists have loaded.
  records: RecordsByPet;
  pendingWrites: boolean;
  // A listener was refused or a shared dog disappeared: this account was removed from it, or it was deleted.
  permissionDenied: boolean;
  failed: boolean;
  offline: boolean;
};

type Loaded<T> = { rows: T; pending: boolean };
type LoadedPet = { [S in keyof PetRecords]?: Loaded<PetRecords[S]> };

const SUBS = ['members', 'preventive', 'visits', 'labs', 'weights'] as const;
const EMPTY: DataState = {
  pets: undefined,
  records: {},
  pendingWrites: false,
  permissionDenied: false,
  failed: false,
  offline: false,
};
const DataContext = createContext<DataState>(EMPTY);

// Firestore can refuse a listener for a moment after sign-in, until it has the new token.
const RETRY_MS = [300, 700];
// Firestore answers from the cache first, also while online.
const OFFLINE_AFTER_MS = 5000;

const isDenied = (error: unknown) => toAppError(error).code === 'PERMISSION_DENIED';

type OnError = (error: unknown) => void;

function listen(start: (onError: OnError) => () => void, onError: OnError): () => void {
  let stop = () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  let tries = 0;
  const run = () => {
    stop = start((error) => {
      if (!isDenied(error) || tries >= RETRY_MS.length) return onError(error);
      timer = setTimeout(run, RETRY_MS[tries++]);
    });
  };
  run();
  return () => {
    clearTimeout(timer);
    stop();
  };
}

type PetListenersProps = {
  petId: string;
  // The server does not have this dog yet, so it refuses its lists. The rows already on the phone stay.
  unsynced: boolean;
  onChange: (petId: string, update: ((current: LoadedPet) => LoadedPet) | null) => void;
  onError: OnError;
};

// One per dog, so adding or removing a dog never restarts the listeners of the others.
function PetListeners({ petId, unsynced, onChange, onError }: PetListenersProps) {
  useEffect(() => () => onChange(petId, null), [petId, onChange]);

  // Starts again once the server has the dog.
  useEffect(() => {
    const stops = SUBS.map((sub) =>
      listen(
        (onRefused) =>
          watchSub(
            petId,
            sub,
            (rows, pending) => onChange(petId, (current) => ({ ...current, [sub]: { rows, pending } })),
            onRefused,
          ),
        (error) => {
          if (!unsynced || !isDenied(error)) onError(error);
        },
      ),
    );
    return () => stops.forEach((stop) => stop());
  }, [petId, unsynced, onChange, onError]);
  return null;
}

type SignedInDataProps = { uid: string; paused: boolean; children: ReactNode };

function SignedInData({ uid, paused, children }: SignedInDataProps) {
  const [pets, setPets] = useState<Loaded<Pet[]> & { fromCache: boolean }>();
  const [loaded, setLoaded] = useState<Record<string, LoadedPet>>({});
  const [denied, setDenied] = useState(false);
  const [failed, setFailed] = useState(false);
  const [cachedLong, setCachedLong] = useState(false);
  const sharedIds = useRef<string[]>([]);

  // Stable for the lifetime of the provider, so the listeners are never restarted by a render.
  const [{ onChange, onError }] = useState(() => ({
    onChange: (petId: string, update: ((current: LoadedPet) => LoadedPet) | null) =>
      setLoaded(({ [petId]: current, ...others }) => (update ? { ...others, [petId]: update(current ?? {}) } : others)),
    onError: (error: unknown) => (isDenied(error) ? setDenied(true) : setFailed(true)),
  }));

  useEffect(() => {
    if (paused) return;
    return listen(
      (onRefused) =>
        watchMyPets(
          uid,
          (rows, pending, fromCache) => {
            // Only an owner can delete or leave a dog, so a missing shared dog means access was removed.
            if (sharedIds.current.some((id) => !rows.some((pet) => pet.id === id))) setDenied(true);
            sharedIds.current = rows.filter(({ ownerId }) => ownerId !== uid).map(({ id }) => id);
            setPets({ rows, pending, fromCache });
          },
          onRefused,
        ),
      onError,
    );
  }, [uid, paused, onError]);

  const fromCache = pets?.fromCache ?? false;
  useEffect(() => {
    if (!fromCache) return;
    const timer = setTimeout(() => setCachedLong(true), OFFLINE_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setCachedLong(false);
    };
  }, [fromCache]);

  const value = useMemo<DataState>(() => {
    const records: RecordsByPet = {};
    for (const [petId, { members, preventive, visits, labs, weights }] of Object.entries(loaded)) {
      if (!members || !preventive || !visits || !labs || !weights) continue;
      records[petId] = {
        members: members.rows,
        preventive: preventive.rows,
        visits: visits.rows,
        labs: labs.rows,
        weights: weights.rows,
      };
    }
    const lists = Object.values(loaded).flatMap((pet) => Object.values(pet));
    return {
      pets:
        pets &&
        [...pets.rows].sort((a, b) =>
          newestFirst({ date: '', at: a.createdAt, id: a.id }, { date: '', at: b.createdAt, id: b.id }),
        ),
      records,
      pendingWrites: Boolean(pets?.pending) || lists.some((list) => list.pending),
      permissionDenied: denied,
      failed,
      offline: fromCache && cachedLong,
    };
  }, [pets, loaded, denied, failed, fromCache, cachedLong]);

  return (
    <DataContext value={value}>
      {!paused &&
        pets?.rows.map(({ id, createdAt }) => (
          <PetListeners key={id} petId={id} unsynced={!createdAt} onChange={onChange} onError={onError} />
        ))}
      {children}
    </DataContext>
  );
}

export function DataProvider({ children }: { children: ReactNode }) {
  const { user, signingOut } = useAuth();
  if (!user) return <DataContext value={EMPTY}>{children}</DataContext>;
  // The key drops all data of one account before another one loads.
  return (
    // Clearing the cache stops Firestore, so nothing may listen during sign-out.
    <SignedInData key={user.uid} uid={user.uid} paused={signingOut}>
      {children}
    </SignedInData>
  );
}

export const useData = () => useContext(DataContext);
