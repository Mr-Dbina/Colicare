import { Platform, TurboModuleRegistry } from 'react-native';

import { config } from '@/lib/config';
import { copy } from '@/lib/copy';
import { AppError, toAppError } from '@/lib/errors';

import { getGoogleIdToken } from './googleBridge';

const PICKER_LIMIT_MS = 120_000;

const cancelled = () => new AppError('GOOGLE_CANCELLED', copy.auth.signIn.cancelled);

// The package throws on import where its native module is missing, so look for the module first.
function loadNative() {
  if (Platform.OS !== 'android' || !config.googleWebClientId || !TurboModuleRegistry.get('RNGoogleSignin')) return null;
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- must not load without the native module
  return require('@react-native-google-signin/google-signin') as typeof import('@react-native-google-signin/google-signin');
}

function nativeError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  const code = (error as { code?: unknown } | null)?.code;
  if (code === '7') return new AppError('OFFLINE', copy.errors.offlineSignIn, true);
  // DEVELOPER_ERROR: the build's SHA-1 is not registered on an Android OAuth client.
  return toAppError({ code: code === '10' ? 'GOOGLE_AUTH_NOT_CONFIGURED' : 'GOOGLE_UNAVAILABLE' });
}

// Google cannot be told to stop, so Cancel and the time limit only stop waiting for it.
async function waitFor<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  let stop = () => {};
  const stopped = new Promise<never>((_resolve, reject) => {
    const abort = () => reject(cancelled());
    const timer = setTimeout(
      () => reject(new AppError('CLIENT_TIMEOUT', copy.auth.signIn.googleTimeout, true)),
      PICKER_LIMIT_MS,
    );
    signal.addEventListener('abort', abort);
    stop = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
    };
  });
  try {
    return await Promise.race([work, stopped]);
  } finally {
    stop();
  }
}

// Android builds show Google's account picker over the app. Everything else uses the Worker browser flow.
export async function getIdToken(signal: AbortSignal): Promise<string> {
  const native = loadNative();
  if (!native) return getGoogleIdToken(signal);
  const { GoogleSignin } = native;

  const pick = async () => {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    GoogleSignin.configure({ webClientId: config.googleWebClientId });
    // Without this, Google silently reuses the last account instead of showing the picker.
    await GoogleSignin.signOut().catch(() => null);
    if (signal.aborted) throw cancelled();
    return GoogleSignin.signIn();
  };
  try {
    const result = await waitFor(pick(), signal);
    if (result.type === 'cancelled') throw cancelled();
    if (!result.data.idToken) throw toAppError({ code: 'GOOGLE_UNAVAILABLE' });
    return result.data.idToken;
  } catch (error) {
    throw nativeError(error);
  }
}
