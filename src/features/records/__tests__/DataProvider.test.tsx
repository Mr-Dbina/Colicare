import { act, render } from '@testing-library/react-native';

import { DataProvider, useData } from '../DataProvider';

type Listener = {
  onRows: (rows: unknown[], pending: boolean, fromCache?: boolean) => void;
  onError: (error: unknown) => void;
};
const mockListeners = new Map<string, Listener>();
let mockUser: { uid: string } | null;
let mockSigningOut: boolean;

function mockListen(key: string, onRows: Listener['onRows'], onError: Listener['onError']) {
  mockListeners.set(key, { onRows, onError });
  return () => mockListeners.delete(key);
}
jest.mock('@/features/auth/AuthProvider', () => ({ useAuth: () => ({ user: mockUser, signingOut: mockSigningOut }) }));
jest.mock('@/features/pets/pets', () => ({
  watchMyPets: (uid: string, onRows: never, onError: never) => mockListen(uid, onRows, onError),
}));
jest.mock('../store', () => ({
  watchSub: (petId: string, sub: string, onRows: never, onError: never) =>
    mockListen(`${petId}/${sub}`, onRows, onError),
}));

const SUBS = ['members', 'preventive', 'visits', 'labs', 'weights'];
const seen = jest.fn<void, [ReturnType<typeof useData>]>();
const latest = () => seen.mock.lastCall![0];

function Probe() {
  seen(useData());
  return null;
}
const app = () => (
  <DataProvider>
    <Probe />
  </DataProvider>
);
const emit = (key: string, rows: unknown[], pending = false) =>
  act(async () => mockListeners.get(key)!.onRows(rows, pending));
const loadPet = async (petId: string) => {
  for (const sub of SUBS) await emit(`${petId}/${sub}`, []);
};

beforeEach(() => {
  mockListeners.clear();
  mockUser = { uid: 'ana' };
  mockSigningOut = false;
});
afterEach(() => jest.useRealTimers());

const DENIED = { code: 'firestore/permission-denied' };
const OWN = { id: 'papu', ownerId: 'ana', createdAt: { toMillis: () => 1 } };
const SHARED = { ...OWN, ownerId: 'ben' };
const deny = (key: string) => act(async () => mockListeners.get(key)!.onError(DENIED));
const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

describe('DataProvider', () => {
  it('shows a dog only after all of its lists have loaded', async () => {
    await render(app());
    expect(latest().pets).toBeUndefined();
    await emit('ana', [{ id: 'papu' }]);
    expect(latest().pets).toEqual([{ id: 'papu' }]);
    expect(latest().records.papu).toBeUndefined();
    await loadPet('papu');
    expect(latest().records.papu).toEqual({ members: [], preventive: [], visits: [], labs: [], weights: [] });
  });

  it('keeps the listeners of other dogs when one is added or removed', async () => {
    await render(app());
    await emit('ana', [{ id: 'papu' }]);
    await loadPet('papu');
    const before = mockListeners.get('papu/labs');
    await emit('ana', [{ id: 'papu' }, { id: 'puma' }]);
    await loadPet('puma');
    await emit('ana', [{ id: 'papu' }]);
    expect(mockListeners.get('papu/labs')).toBe(before);
    expect([...mockListeners.keys()].filter((key) => key.startsWith('puma'))).toEqual([]);
    expect(Object.keys(latest().records)).toEqual(['papu']);
  });

  it('reports unsynced changes from any list', async () => {
    await render(app());
    await emit('ana', [{ id: 'papu' }]);
    await loadPet('papu');
    expect(latest().pendingWrites).toBe(false);
    await emit('papu/weights', [{ id: '2026-01-01' }], true);
    expect(latest().pendingWrites).toBe(true);
    await emit('papu/weights', [{ id: '2026-01-01' }]);
    expect(latest().pendingWrites).toBe(false);
  });

  it('tells a refused listener from other failures', async () => {
    jest.useFakeTimers();
    await render(app());
    await emit('ana', [OWN]);
    await act(async () => mockListeners.get('ana')!.onError({ code: 'firestore/unavailable' }));
    expect(latest()).toMatchObject({ failed: true, permissionDenied: false });
  });

  // Firestore can refuse a listener for a moment after sign-in, until it has the new token.
  it('retries a refused listener after 300 and 700 ms before reporting lost access', async () => {
    jest.useFakeTimers();
    await render(app());
    await deny('ana');
    await wait(300);
    await deny('ana');
    expect(latest().permissionDenied).toBe(false);
    await wait(700);
    await emit('ana', [OWN]);
    expect(latest().pets).toEqual([OWN]);
    await deny('ana');
    expect(latest().permissionDenied).toBe(true);
  });

  // The server refuses the lists of a dog it has not saved yet. That must never look like lost access.
  it('waits for the server to have a new dog, keeps its records, and listens again', async () => {
    jest.useFakeTimers();
    await render(app());
    await emit('ana', [{ ...OWN, createdAt: null }], true);
    await loadPet('papu');
    for (const ms of [300, 700, 5000]) {
      await deny('papu/labs');
      await wait(ms);
      if (!mockListeners.has('papu/labs')) break;
    }
    expect(latest().permissionDenied).toBe(false);
    expect(latest().records.papu).toBeDefined();
    await emit('ana', [OWN]);
    expect(latest().records.papu).toBeDefined();
    await emit('papu/labs', [{ id: 'lab' }]);
    expect(latest().records.papu?.labs).toEqual([{ id: 'lab' }]);
  });

  it('reports lost access when a dog shared by someone else disappears, but not an own dog', async () => {
    await render(app());
    await emit('ana', [OWN, { ...SHARED, id: 'puma' }]);
    await emit('ana', [{ ...SHARED, id: 'puma' }]);
    expect(latest().permissionDenied).toBe(false);
    await emit('ana', []);
    expect(latest().permissionDenied).toBe(true);
  });

  it('shows the newest dog first', async () => {
    await render(app());
    const at = (id: string, millis: number) => ({ ...OWN, id, createdAt: { toMillis: () => millis } });
    await emit('ana', [at('old', 1), { ...OWN, id: 'unsynced', createdAt: null }, at('new', 2)]);
    expect(latest().pets?.map(({ id }) => id)).toEqual(['unsynced', 'new', 'old']);
  });

  it('reports offline only after the data stayed cached for 5 s, and clears at once', async () => {
    jest.useFakeTimers();
    await render(app());
    const cached = (fromCache: boolean) => act(async () => mockListeners.get('ana')!.onRows([], false, fromCache));
    await cached(true);
    await wait(4999);
    expect(latest().offline).toBe(false);
    await wait(1);
    expect(latest().offline).toBe(true);
    await cached(false);
    expect(latest().offline).toBe(false);
    await cached(true);
    expect(latest().offline).toBe(false);
  });

  // Clearing the cache stops Firestore, so listeners must be gone first and come back if it fails.
  it('stops listening while signing out, and listens again when sign-out is cancelled', async () => {
    const { rerender } = await render(app());
    await emit('ana', [OWN]);
    mockSigningOut = true;
    await rerender(app());
    expect(mockListeners.size).toBe(0);
    mockSigningOut = false;
    await rerender(app());
    expect(mockListeners.has('ana')).toBe(true);
    expect(mockListeners.has('papu/labs')).toBe(true);
  });

  it('stops every listener on sign-out and never shows old data to the next account', async () => {
    const { rerender } = await render(app());
    await emit('ana', [{ id: 'papu' }]);
    await loadPet('papu');
    mockUser = null;
    await rerender(app());
    expect(mockListeners.size).toBe(0);
    expect(latest()).toMatchObject({ pets: undefined, records: {} });
    mockUser = { uid: 'ben' };
    await rerender(app());
    expect([...mockListeners.keys()]).toEqual(['ben']);
    expect(latest()).toMatchObject({ pets: undefined, records: {} });
  });
});
