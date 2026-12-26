const mockApp = { name: '[DEFAULT]' };
const mockAuth = { currentUser: null };
const mockDb = { type: 'firestore' };
const mockConnectAuthEmulator = jest.fn();
const mockConnectFirestoreEmulator = jest.fn();
const mockSignInWithCredential = jest.fn();
const mockSignInWithEmail = jest.fn();
const mockCreateUser = jest.fn();
const mockUpdateProfile = jest.fn();
const mockSignOut = jest.fn();
const mockGetDoc = jest.fn();
const mockSetDoc = jest.fn();
const mockTerminate = jest.fn();
const mockClearPersistence = jest.fn();
const mockWaitForPendingWrites = jest.fn();

jest.mock('@react-native-firebase/app', () => ({
  getApp: jest.fn(() => mockApp),
  getApps: jest.fn(() => [mockApp]),
}));

jest.mock('@react-native-firebase/auth', () => ({
  GoogleAuthProvider: Object.assign(
    jest.fn(function GoogleAuthProvider() {
      throw new Error('`new GoogleAuthProvider()` is not supported on the native Firebase SDKs.');
    }),
    { credential: (idToken: string) => ({ idToken }) },
  ),
  signInWithCredential: (...args: unknown[]) => mockSignInWithCredential(...args),
  signInWithEmailAndPassword: (...args: unknown[]) => mockSignInWithEmail(...args),
  createUserWithEmailAndPassword: (...args: unknown[]) => mockCreateUser(...args),
  updateProfile: (...args: unknown[]) => mockUpdateProfile(...args),
  signOut: (...args: unknown[]) => mockSignOut(...args),
  connectAuthEmulator: (...args: unknown[]) => mockConnectAuthEmulator(...args),
  getAuth: jest.fn(() => mockAuth),
}));

jest.mock('@react-native-firebase/firestore', () => ({
  connectFirestoreEmulator: (...args: unknown[]) => mockConnectFirestoreEmulator(...args),
  getFirestore: jest.fn(() => mockDb),
  doc: (_db: unknown, ...path: string[]) => path.join('/'),
  serverTimestamp: () => 'server-time',
  getDoc: (...args: unknown[]) => mockGetDoc(...args),
  setDoc: (...args: unknown[]) => mockSetDoc(...args),
  terminate: (...args: unknown[]) => mockTerminate(...args),
  clearPersistence: (...args: unknown[]) => mockClearPersistence(...args),
  waitForPendingWrites: (...args: unknown[]) => mockWaitForPendingWrites(...args),
}));

const REQUIRED = {
  EXPO_PUBLIC_FIREBASE_API_KEY: 'key',
  EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: 'demo.firebaseapp.com',
  EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'demo',
  EXPO_PUBLIC_FIREBASE_APP_ID: 'app',
};

const ORIGINAL_ENV = { ...process.env };

function loadFirebase(env: Record<string, string | undefined>, dev = true) {
  for (const key of Object.keys(process.env)) {
    if (key.startsWith('EXPO_PUBLIC_')) delete process.env[key];
  }
  Object.assign(process.env, { ...REQUIRED, ...env });
  (globalThis as unknown as { __DEV__: boolean }).__DEV__ = dev;
  let loaded: typeof import('../firebase') | undefined;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- isolateModules needs a fresh synchronous load
    loaded = require('../firebase');
  });
  return loaded!;
}

afterAll(() => {
  process.env = ORIGINAL_ENV;
  (globalThis as unknown as { __DEV__: boolean }).__DEV__ = true;
});

beforeEach(() => {
  mockConnectAuthEmulator.mockClear();
  mockConnectFirestoreEmulator.mockClear();
});

describe('firebase module', () => {
  it('exports auth and db bound to the default app', () => {
    const firebase = loadFirebase({});
    expect(firebase.auth).toBe(mockAuth);
    expect(firebase.db).toBe(mockDb);
    expect(mockConnectAuthEmulator).not.toHaveBeenCalled();
    expect(mockConnectFirestoreEmulator).not.toHaveBeenCalled();
  });

  it('signs in to Firebase with the Google ID token', async () => {
    await loadFirebase({}).signInWithGoogleIdToken('id-token');
    expect(mockSignInWithCredential).toHaveBeenCalledWith(mockAuth, { idToken: 'id-token' });
  });

  it('signs in with email and password', async () => {
    await loadFirebase({}).signInWithEmail('a@example.com', 'password1');
    expect(mockSignInWithEmail).toHaveBeenCalledWith(mockAuth, 'a@example.com', 'password1');
  });

  it('registers and saves the display name', async () => {
    const user = { uid: 'u1' };
    mockCreateUser.mockResolvedValue({ user });
    await loadFirebase({}).registerWithEmail('Ana', 'a@example.com', 'password1');
    expect(mockCreateUser).toHaveBeenCalledWith(mockAuth, 'a@example.com', 'password1');
    expect(mockUpdateProfile).toHaveBeenCalledWith(user, { displayName: 'Ana' });
  });

  it('still succeeds when only the display name fails, because the account exists', async () => {
    mockCreateUser.mockResolvedValue({ user: { uid: 'u1' } });
    mockUpdateProfile.mockRejectedValueOnce(new Error('network'));
    await expect(loadFirebase({}).registerWithEmail('Ana', 'a@example.com', 'password1')).resolves.toBeUndefined();
  });

  it('connects dev auth and firestore emulators only when switched on', () => {
    loadFirebase({
      EXPO_PUBLIC_USE_FIREBASE_EMULATORS: 'true',
      EXPO_PUBLIC_FIREBASE_EMULATOR_HOST: '10.0.2.2',
    });
    expect(mockConnectAuthEmulator).toHaveBeenCalledWith(mockAuth, 'http://10.0.2.2:9099', {
      disableWarnings: true,
    });
    expect(mockConnectFirestoreEmulator).toHaveBeenCalledWith(mockDb, '10.0.2.2', 8085);
  });

  it('ignores the emulator switch in production builds', () => {
    loadFirebase({ EXPO_PUBLIC_USE_FIREBASE_EMULATORS: 'true', EXPO_PUBLIC_FIREBASE_EMULATOR_HOST: '10.0.2.2' }, false);
    expect(mockConnectAuthEmulator).not.toHaveBeenCalled();
    expect(mockConnectFirestoreEmulator).not.toHaveBeenCalled();
  });

  it('fails fast when required config is missing', () => {
    expect(() => loadFirebase({ EXPO_PUBLIC_FIREBASE_API_KEY: '' })).toThrow(
      'Missing required environment variable: EXPO_PUBLIC_FIREBASE_API_KEY',
    );
  });
});

describe('users/{uid} profile', () => {
  const user = (over = {}) => ({ uid: 'u1', email: 'Ana@Example.com', displayName: 'Ana', ...over }) as never;
  const missing = { exists: () => false };

  beforeEach(() => {
    mockGetDoc.mockReset().mockResolvedValue(missing);
    mockSetDoc.mockReset().mockResolvedValue(undefined);
    mockCreateUser.mockReset();
  });

  it('loads an existing profile without writing', async () => {
    const saved = { uid: 'u1', displayName: 'Saved', preferredUnit: 'lb' };
    mockGetDoc.mockResolvedValue({ exists: () => true, data: () => saved });
    await expect(loadFirebase({}).loadProfile(user())).resolves.toBe(saved);
    expect(mockSetDoc).not.toHaveBeenCalled();
  });

  it('creates a missing profile with exactly the fields the rules allow', async () => {
    await loadFirebase({}).loadProfile(user());
    expect(mockSetDoc).toHaveBeenCalledWith('users/u1', {
      uid: 'u1',
      displayName: 'Ana',
      email: 'ana@example.com',
      preferredUnit: 'kg',
      remindersEnabled: true,
      createdAt: 'server-time',
      updatedAt: 'server-time',
    });
  });

  it.each([
    [null, 'ana'],
    ['   ', 'ana'],
    ['x'.repeat(90), 'x'.repeat(80)],
  ])('keeps the name within the rules for %p', async (displayName, expected) => {
    await expect(loadFirebase({}).loadProfile(user({ displayName }))).resolves.toMatchObject({ displayName: expected });
  });

  it('uses the name typed at sign-up when the listener runs before it is saved', async () => {
    const firebase = loadFirebase({});
    mockCreateUser.mockResolvedValue({ user: { uid: 'u1' } });
    await firebase.registerWithEmail('Typed', 'ana@example.com', 'password1');
    await expect(firebase.loadProfile(user({ displayName: null }))).resolves.toMatchObject({ displayName: 'Typed' });
  });

  it('forgets the typed name when sign-up fails', async () => {
    const firebase = loadFirebase({});
    mockCreateUser.mockRejectedValue({ code: 'auth/email-already-in-use' });
    await expect(firebase.registerWithEmail('Typed', 'ana@example.com', 'password1')).rejects.toBeTruthy();
    await expect(firebase.loadProfile(user())).resolves.toMatchObject({ displayName: 'Ana' });
  });
});

describe('sign-out', () => {
  beforeEach(() => {
    for (const mock of [mockTerminate, mockClearPersistence, mockSignOut])
      mock.mockReset().mockResolvedValue(undefined);
  });

  it('reports synced, unknown, and still waiting after 3 seconds', async () => {
    const firebase = loadFirebase({});
    mockWaitForPendingWrites.mockResolvedValueOnce(undefined);
    await expect(firebase.hasUnsyncedWrites()).resolves.toBe(false);
    mockWaitForPendingWrites.mockRejectedValueOnce(new Error('unknown'));
    await expect(firebase.hasUnsyncedWrites()).resolves.toBe(true);
    jest.useFakeTimers();
    try {
      mockWaitForPendingWrites.mockReturnValueOnce(new Promise(() => {}));
      const waiting = firebase.hasUnsyncedWrites();
      await jest.advanceTimersByTimeAsync(3000);
      await expect(waiting).resolves.toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });

  it('clears the cache, then signs out', async () => {
    await loadFirebase({}).signOutAndClear();
    const order = [mockTerminate, mockClearPersistence, mockSignOut].map((mock) => mock.mock.invocationCallOrder[0]);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(mockSignOut).toHaveBeenCalledWith(mockAuth);
    expect(mockConnectFirestoreEmulator).not.toHaveBeenCalled();
  });

  it('stays signed in when the cache cannot be cleared', async () => {
    mockClearPersistence.mockRejectedValue(new Error('busy'));
    await expect(loadFirebase({}).signOutAndClear()).rejects.toThrow('busy');
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it('reconnects the Firestore emulator after terminate', async () => {
    await loadFirebase({ EXPO_PUBLIC_USE_FIREBASE_EMULATORS: 'true' }).signOutAndClear();
    expect(mockConnectFirestoreEmulator).toHaveBeenCalledTimes(2);
  });
});
