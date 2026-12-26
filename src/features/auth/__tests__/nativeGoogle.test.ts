import { Platform, TurboModuleRegistry } from 'react-native';

import { getIdToken } from '../nativeGoogle';

const mockGoogle = { hasPlayServices: jest.fn(), configure: jest.fn(), signOut: jest.fn(), signIn: jest.fn() };
const mockBridge = jest.fn();
jest.mock('@react-native-google-signin/google-signin', () => ({ GoogleSignin: mockGoogle }));
jest.mock('@/lib/config', () => ({ config: { workerUrl: 'http://worker.test', googleWebClientId: 'web-client' } }));
jest.mock('../googleBridge', () => ({ getGoogleIdToken: () => mockBridge() }));

const getModule = TurboModuleRegistry.get.bind(TurboModuleRegistry);
let nativePresent: boolean;
const start = (controller = new AbortController()) => getIdToken(controller.signal);

beforeEach(() => {
  jest.clearAllMocks();
  nativePresent = true;
  jest.replaceProperty(Platform, 'OS', 'android');
  jest
    .spyOn(TurboModuleRegistry, 'get')
    .mockImplementation((name) =>
      name === 'RNGoogleSignin' ? (nativePresent ? ({} as never) : null) : getModule(name),
    );
  mockGoogle.hasPlayServices.mockResolvedValue(true);
  mockGoogle.signOut.mockResolvedValue(null);
  mockGoogle.signIn.mockResolvedValue({ type: 'success', data: { idToken: 'id-token' } });
  mockBridge.mockResolvedValue('bridge-token');
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('Google account picker', () => {
  it('returns the token of the picked account without the browser', async () => {
    await expect(start()).resolves.toBe('id-token');
    expect(mockGoogle.configure).toHaveBeenCalledWith({ webClientId: 'web-client' });
    expect(mockGoogle.signOut).toHaveBeenCalledTimes(1);
    expect(mockBridge).not.toHaveBeenCalled();
  });

  it('uses the Worker browser flow when the build has no picker', async () => {
    nativePresent = false;
    await expect(start()).resolves.toBe('bridge-token');
    expect(mockGoogle.signIn).not.toHaveBeenCalled();
  });

  it('treats a closed picker as a cancel', async () => {
    mockGoogle.signIn.mockResolvedValue({ type: 'cancelled', data: null });
    await expect(start()).rejects.toMatchObject({ code: 'GOOGLE_CANCELLED' });
  });

  it.each([
    ['7', 'OFFLINE'],
    ['10', 'GOOGLE_NOT_CONFIGURED'],
    ['PLAY_SERVICES_NOT_AVAILABLE', 'GOOGLE_UNAVAILABLE'],
  ])('maps Google error %s to %s', async (code, expected) => {
    mockGoogle.signIn.mockRejectedValue(Object.assign(new Error('native'), { code }));
    await expect(start()).rejects.toMatchObject({ code: expected });
  });

  it('stops waiting on Cancel and never opens the picker late', async () => {
    let ready = (_ok: boolean) => {};
    mockGoogle.hasPlayServices.mockReturnValue(new Promise((resolve) => (ready = resolve)));
    const controller = new AbortController();
    const result = start(controller);
    controller.abort();
    await expect(result).rejects.toMatchObject({ code: 'GOOGLE_CANCELLED' });
    ready(true);
    await new Promise((resolve) => setImmediate(resolve));
    expect(mockGoogle.signIn).not.toHaveBeenCalled();
  });

  it('gives up after 2 minutes', async () => {
    jest.useFakeTimers();
    mockGoogle.signIn.mockReturnValue(new Promise(() => {}));
    const result = expect(start()).rejects.toMatchObject({ code: 'CLIENT_TIMEOUT' });
    await jest.advanceTimersByTimeAsync(120_000);
    await result;
  });
});
