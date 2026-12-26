import { AppState, Linking } from 'react-native';

import { config } from '@/lib/config';

import { getGoogleIdToken } from '../googleBridge';

jest.mock('@/lib/config', () => ({ config: { workerUrl: 'http://localhost:8787' } }));

const STATE = 'a'.repeat(64);
const START = { url: `https://accounts.google.com/o/oauth2/v2/auth?state=${STATE}`, state: STATE };
const mockFetch = jest.fn();
const originalFetch = globalThis.fetch;

const ok = (data: unknown) => ({ json: async () => ({ success: true, data, error: null }) });
const fail = (code: string) => ({ json: async () => ({ success: false, data: null, error: { code } }) });

function begin() {
  const controller = new AbortController();
  const outcome = getGoogleIdToken(controller.signal).then(
    (token) => token,
    (error) => error.code,
  );
  return { controller, outcome };
}

beforeEach(() => {
  jest.useFakeTimers();
  mockFetch.mockReset();
  globalThis.fetch = mockFetch as unknown as typeof fetch;
  jest.spyOn(Linking, 'openURL').mockReset().mockResolvedValue(undefined);
  AppState.currentState = 'active';
  (config as { workerUrl?: string }).workerUrl = 'http://localhost:8787';
});

afterEach(() => {
  jest.useRealTimers();
  globalThis.fetch = originalFetch;
});

describe('getGoogleIdToken', () => {
  it('opens Google, polls while pending, and returns the ID token', async () => {
    mockFetch
      .mockResolvedValueOnce(ok(START))
      .mockResolvedValueOnce(ok({ status: 'pending' }))
      .mockResolvedValueOnce(ok({ status: 'complete', idToken: 'token' }));
    const { outcome } = begin();
    await jest.advanceTimersByTimeAsync(3000);
    expect(await outcome).toBe('token');
    expect(Linking.openURL).toHaveBeenCalledWith(START.url);
    expect(mockFetch).toHaveBeenLastCalledWith(
      `http://localhost:8787/v1/auth/google/status?state=${STATE}`,
      expect.objectContaining({ method: 'GET' }),
    );
  });

  it('does not poll behind the browser and still completes after the cap', async () => {
    mockFetch.mockResolvedValueOnce(ok(START)).mockResolvedValueOnce(ok({ status: 'complete', idToken: 'token' }));
    const { outcome } = begin();
    AppState.currentState = 'background';
    await jest.advanceTimersByTimeAsync(130_000);
    expect(mockFetch).toHaveBeenCalledTimes(1);
    AppState.currentState = 'active';
    await jest.advanceTimersByTimeAsync(1500);
    expect(await outcome).toBe('token');
  });

  it('times out after 120 s of pending', async () => {
    mockFetch.mockResolvedValue(ok({ status: 'pending' })).mockResolvedValueOnce(ok(START));
    const { outcome } = begin();
    await jest.advanceTimersByTimeAsync(121_500);
    expect(await outcome).toBe('CLIENT_TIMEOUT');
  });

  // Mirrors worker/src/ratelimit.ts: start and status share 30 requests per 10 minutes.
  function limitedWorker(completeAtMs: number) {
    const startedAt = Date.now();
    let requests = 0;
    mockFetch.mockImplementation(async (url: string) => {
      requests += 1;
      if (requests > 30) return fail('RATE_LIMITED');
      if (url.endsWith('/start')) return ok(START);
      return ok(
        Date.now() - startedAt >= completeAtMs ? { status: 'complete', idToken: 'token' } : { status: 'pending' },
      );
    });
  }

  it('completes a foreground sign-in that takes longer than 45 s without hitting the rate limit', async () => {
    limitedWorker(100_000);
    const { outcome } = begin();
    await jest.advanceTimersByTimeAsync(121_500);
    expect(await outcome).toBe('token');
  });

  it('fits two full 120 s attempts inside one rate-limit window', async () => {
    limitedWorker(Infinity);
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const { outcome } = begin();
      await jest.advanceTimersByTimeAsync(121_500);
      expect(await outcome).toBe('CLIENT_TIMEOUT');
    }
  });

  it('polls right after returning to the app even when backed off', async () => {
    limitedWorker(65_000);
    const { outcome } = begin();
    await jest.advanceTimersByTimeAsync(61_500);
    AppState.currentState = 'background';
    await jest.advanceTimersByTimeAsync(4500);
    AppState.currentState = 'active';
    const before = mockFetch.mock.calls.length;
    await jest.advanceTimersByTimeAsync(1500);
    expect(mockFetch).toHaveBeenCalledTimes(before + 1);
    expect(await outcome).toBe('token');
  });

  it('stops polling and reports a 429 that still happens', async () => {
    mockFetch.mockResolvedValue(fail('RATE_LIMITED')).mockResolvedValueOnce(ok(START));
    const { outcome } = begin();
    await jest.advanceTimersByTimeAsync(30_000);
    expect(await outcome).toBe('RATE_LIMITED');
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('stops when the user cancels', async () => {
    mockFetch.mockResolvedValue(ok({ status: 'pending' })).mockResolvedValueOnce(ok(START));
    const { controller, outcome } = begin();
    await jest.advanceTimersByTimeAsync(1500);
    controller.abort();
    expect(await outcome).toBe('GOOGLE_CANCELLED');
    expect(jest.getTimerCount()).toBe(0);
  });

  it('retries a network drop during polling', async () => {
    mockFetch
      .mockResolvedValueOnce(ok(START))
      .mockRejectedValueOnce(new TypeError('Network request failed'))
      .mockResolvedValueOnce(ok({ status: 'complete', idToken: 'token' }));
    const { outcome } = begin();
    await jest.advanceTimersByTimeAsync(3000);
    expect(await outcome).toBe('token');
  });

  it.each([
    ['cancelled', 'GOOGLE_CANCELLED'],
    ['expired', 'CLIENT_TIMEOUT'],
    ['failed', 'GOOGLE_UNAVAILABLE'],
  ])('maps a %s result to %s', async (reason, code) => {
    mockFetch.mockResolvedValueOnce(ok(START)).mockResolvedValueOnce(ok({ status: 'error', reason }));
    const { outcome } = begin();
    await jest.advanceTimersByTimeAsync(1500);
    expect(await outcome).toBe(code);
  });

  it.each([
    [
      'not configured',
      () => mockFetch.mockResolvedValueOnce(fail('GOOGLE_AUTH_NOT_CONFIGURED')),
      'GOOGLE_NOT_CONFIGURED',
    ],
    ['rate limited', () => mockFetch.mockResolvedValueOnce(fail('RATE_LIMITED')), 'RATE_LIMITED'],
    ['offline', () => mockFetch.mockRejectedValueOnce(new TypeError('Network request failed')), 'OFFLINE'],
    [
      'a non-Google URL',
      () => mockFetch.mockResolvedValueOnce(ok({ ...START, url: 'https://evil.example/' })),
      'GOOGLE_UNAVAILABLE',
    ],
  ])('never opens the browser when start is %s', async (_name, arrange, code) => {
    arrange();
    expect(await begin().outcome).toBe(code);
    expect(Linking.openURL).not.toHaveBeenCalled();
  });

  it('reports not configured without a Worker URL', async () => {
    (config as { workerUrl?: string }).workerUrl = undefined;
    expect(await begin().outcome).toBe('GOOGLE_NOT_CONFIGURED');
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
