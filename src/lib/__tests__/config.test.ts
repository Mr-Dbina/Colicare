const REQUIRED = {
  EXPO_PUBLIC_FIREBASE_API_KEY: 'key',
  EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: 'demo.firebaseapp.com',
  EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'demo',
  EXPO_PUBLIC_FIREBASE_APP_ID: 'app',
};

const ORIGINAL = { ...process.env };

function loadConfig(env: Record<string, string | undefined>) {
  for (const key of Object.keys(process.env)) {
    if (key.startsWith('EXPO_PUBLIC_')) delete process.env[key];
  }
  Object.assign(process.env, env);
  let loaded: typeof import('../config').config | undefined;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- isolateModules needs a fresh synchronous load
    loaded = require('../config').config;
  });
  return loaded!;
}

afterAll(() => {
  process.env = ORIGINAL;
});

describe('config', () => {
  it('loads with only the required variables and leaves optional ones undefined', () => {
    const config = loadConfig(REQUIRED);
    expect(config).toEqual({
      firebaseApiKey: 'key',
      firebaseAuthDomain: 'demo.firebaseapp.com',
      firebaseProjectId: 'demo',
      firebaseAppId: 'app',
      googleWebClientId: undefined,
      workerUrl: undefined,
    });
  });

  it.each(Object.keys(REQUIRED))('fails fast naming %s when it is empty', (name) => {
    expect(() => loadConfig({ ...REQUIRED, [name]: '  ' })).toThrow(`Missing required environment variable: ${name}`);
  });

  it('names the first missing variable in declaration order', () => {
    expect(() => loadConfig({})).toThrow('Missing required environment variable: EXPO_PUBLIC_FIREBASE_API_KEY');
  });

  it('keeps optional Google client ID and Worker URL and strips trailing slashes', () => {
    const config = loadConfig({
      ...REQUIRED,
      EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'web-id',
      EXPO_PUBLIC_WORKER_URL: 'https://worker.example///',
    });
    expect(config.googleWebClientId).toBe('web-id');
    expect(config.workerUrl).toBe('https://worker.example');
  });
});
