import { AppState, Linking } from 'react-native';

import { config } from '@/lib/config';
import { copy } from '@/lib/copy';
import { AppError, toAppError } from '@/lib/errors';

const POLL_INTERVAL_MS = 1500;
// Start and status share the Worker limit of 30 requests per 10 minutes. Doubling up to 12 s keeps a full
// 120 s attempt at 14 requests, so a second attempt still fits.
const POLL_MAX_DELAY_MS = 12_000;
const POLL_CAP_MS = 120_000;
const REQUEST_TIMEOUT_MS = 10_000;

function cancelled(): AppError {
  return new AppError('GOOGLE_CANCELLED', copy.auth.signIn.cancelled);
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal.addEventListener('abort', done);
  });
}

async function request(path: string, method: 'GET' | 'POST', signal: AbortSignal): Promise<Record<string, unknown>> {
  // React Native fetch has no default timeout, so a dead connection would hang the sign-in.
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timer = setTimeout(abort, REQUEST_TIMEOUT_MS);
  signal.addEventListener('abort', abort);
  try {
    const response = await fetch(`${config.workerUrl}${path}`, { method, signal: controller.signal });
    const body = await response.json().catch(() => null);
    if (body?.success && body.data) return body.data;
    throw toAppError(body?.error ?? { code: 'GOOGLE_UNAVAILABLE' });
  } catch (error) {
    if (signal.aborted) throw cancelled();
    if (error instanceof AppError) throw error;
    throw new AppError('OFFLINE', copy.errors.offlineSignIn, true);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
  }
}

// Runs the Worker browser flow and returns a Google ID token. Abort the signal to cancel.
export async function getGoogleIdToken(signal: AbortSignal): Promise<string> {
  if (!config.workerUrl) throw toAppError({ code: 'GOOGLE_AUTH_NOT_CONFIGURED' });

  const { url, state } = await request('/v1/auth/google/start', 'POST', signal);
  if (
    typeof url !== 'string' ||
    !url.startsWith('https://accounts.google.com/') ||
    typeof state !== 'string' ||
    !/^[0-9a-f]{64}$/.test(state)
  ) {
    throw toAppError({ code: 'GOOGLE_UNAVAILABLE' });
  }
  if (signal.aborted) throw cancelled();
  await Linking.openURL(url);

  const deadline = Date.now() + POLL_CAP_MS;
  let delay = POLL_INTERVAL_MS;
  let nextPollAt = 0;
  while (true) {
    await sleep(POLL_INTERVAL_MS, signal);
    if (signal.aborted) throw cancelled();
    // Polling behind the browser would waste the limit. The first check after returning is never delayed.
    if (AppState.currentState !== 'active') {
      nextPollAt = 0;
      continue;
    }
    if (Date.now() < Math.min(nextPollAt, deadline)) continue;

    let result: Record<string, unknown> = { status: 'pending' };
    try {
      result = await request(`/v1/auth/google/status?state=${state}`, 'GET', signal);
    } catch (error) {
      // A network drop is retried until the deadline.
      if (toAppError(error).code !== 'OFFLINE' || Date.now() >= deadline) throw error;
    }
    if (result.status === 'complete' && typeof result.idToken === 'string') return result.idToken;
    if (result.status !== 'pending') {
      if (result.reason === 'cancelled') throw cancelled();
      if (result.reason === 'expired') throw new AppError('CLIENT_TIMEOUT', copy.auth.signIn.googleTimeout, true);
      throw toAppError({ code: 'GOOGLE_UNAVAILABLE' });
    }
    // Checked after the poll so a slow sign-in that finished in the browser still succeeds.
    if (Date.now() >= deadline) throw new AppError('CLIENT_TIMEOUT', copy.auth.signIn.googleTimeout, true);
    nextPollAt = Date.now() + delay;
    delay = Math.min(delay * 2, POLL_MAX_DELAY_MS);
  }
}
