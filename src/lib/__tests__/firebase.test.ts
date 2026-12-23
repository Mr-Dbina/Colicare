const mockApp = { name: '[DEFAULT]' };
const mockAuth = { currentUser: null };
const mockDb = { type: 'firestore' };
const mockConnectAuthEmulator = jest.fn();
const mockConnectFirestoreEmulator = jest.fn();

jest.mock('@react-native-firebase/app', () => ({
  getApp: jest.fn(() => mockApp),
  getApps: jest.fn(() => [mockApp]),
}));

jest.mock('@react-native-firebase/auth', () => ({
  GoogleAuthProvider: jest.fn(function GoogleAuthProvider() {
    return { providerId: 'google.com' };
  }),
  connectAuthEmulator: (...args: unknown[]) => mockConnectAuthEmulator(...args),
  getAuth: jest.fn(() => mockAuth),
}));

jest.mock('@react-native-firebase/firestore', () => ({
  connectFirestoreEmulator: (...args: unknown[]) => mockConnectFirestoreEmulator(...args),
  getFirestore: jest.fn(() => mockDb),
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
  it('exports auth, db and googleProvider bound to the default app', () => {
    const firebase = loadFirebase({});
    expect(firebase.auth).toBe(mockAuth);
    expect(firebase.db).toBe(mockDb);
    expect(firebase.googleProvider).toEqual({ providerId: 'google.com' });
    expect(mockConnectAuthEmulator).not.toHaveBeenCalled();
    expect(mockConnectFirestoreEmulator).not.toHaveBeenCalled();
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
