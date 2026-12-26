import { copy } from './copy';

export type AppErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'PAYLOAD_TOO_LARGE'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR'
  | 'OFFLINE'
  | 'CLIENT_TIMEOUT'
  | 'INVALID_CREDENTIALS'
  | 'EMAIL_INVALID'
  | 'EMAIL_IN_USE'
  | 'WEAK_PASSWORD'
  | 'PROVIDER_DISABLED'
  | 'GOOGLE_COLLISION'
  | 'GOOGLE_NOT_CONFIGURED'
  | 'GOOGLE_UNAVAILABLE'
  | 'GOOGLE_CANCELLED'
  | 'PERMISSION_DENIED'
  | 'REAUTH_REQUIRED'
  | 'CONFLICT'
  | 'INVITE_NOT_FOUND'
  | 'INVITE_USED'
  | 'INVITE_EXPIRED'
  | 'ALREADY_MEMBER';

export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly retryable: boolean;

  constructor(code: AppErrorCode, message: string, retryable = false) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.retryable = retryable;
  }
}

const WORKER_CODES: Record<string, { code: AppErrorCode; message: string; retryable: boolean }> = {
  VALIDATION_ERROR: { code: 'VALIDATION_ERROR', message: 'Check your entries.', retryable: false },
  UNAUTHORIZED: { code: 'UNAUTHORIZED', message: 'Session expired. Sign in again.', retryable: false },
  PAYLOAD_TOO_LARGE: { code: 'PAYLOAD_TOO_LARGE', message: 'That is too large to send.', retryable: false },
  NOT_FOUND: { code: 'NOT_FOUND', message: "We couldn't find that.", retryable: false },
  RATE_LIMITED: { code: 'RATE_LIMITED', message: copy.errors.tooMany, retryable: true },
  INTERNAL_ERROR: { code: 'INTERNAL_ERROR', message: copy.errors.generic, retryable: true },
  CONFLICT: { code: 'CONFLICT', message: 'This changed on another device. Try again.', retryable: true },
  GOOGLE_AUTH_NOT_CONFIGURED: {
    code: 'GOOGLE_NOT_CONFIGURED',
    message: copy.auth.signIn.googleNotSetUp,
    retryable: false,
  },
  GOOGLE_UNAVAILABLE: { code: 'GOOGLE_UNAVAILABLE', message: copy.auth.signIn.googleUnavailable, retryable: true },
};

const FIREBASE_CODES: Record<string, AppErrorCode> = {
  'auth/invalid-credential': 'INVALID_CREDENTIALS',
  'auth/wrong-password': 'INVALID_CREDENTIALS',
  'auth/user-not-found': 'INVALID_CREDENTIALS',
  'auth/invalid-login-credentials': 'INVALID_CREDENTIALS',
  'auth/invalid-email': 'EMAIL_INVALID',
  'auth/email-already-in-use': 'EMAIL_IN_USE',
  'auth/weak-password': 'WEAK_PASSWORD',
  'auth/account-exists-with-different-credential': 'GOOGLE_COLLISION',
  'auth/operation-not-allowed': 'PROVIDER_DISABLED',
  'auth/network-request-failed': 'OFFLINE',
  'auth/too-many-requests': 'RATE_LIMITED',
  'auth/user-disabled': 'UNAUTHORIZED',
  'auth/requires-recent-login': 'REAUTH_REQUIRED',
  'permission-denied': 'PERMISSION_DENIED',
  unavailable: 'OFFLINE',
};

function codeOf(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code: unknown }).code;
    // React Native Firebase reports firestore/unavailable where the map has unavailable.
    if (typeof code === 'string') return code.replace(/^firestore\//, '');
  }
  return undefined;
}

function firebaseError(code: AppErrorCode): AppError {
  switch (code) {
    case 'INVALID_CREDENTIALS':
      return new AppError(code, copy.auth.signIn.invalid, false);
    case 'EMAIL_INVALID':
      return new AppError(code, copy.validation.email, false);
    case 'EMAIL_IN_USE':
      return new AppError(code, copy.auth.register.emailInUse, false);
    case 'WEAK_PASSWORD':
      return new AppError(code, copy.validation.password, false);
    case 'PROVIDER_DISABLED':
      return new AppError(code, copy.auth.signIn.providerDisabled, false);
    case 'GOOGLE_COLLISION':
      return new AppError(code, copy.auth.signIn.googleCollision, false);
    case 'OFFLINE':
      return new AppError(code, copy.errors.offlineForm, true);
    case 'RATE_LIMITED':
      return new AppError(code, copy.errors.tooMany, true);
    case 'UNAUTHORIZED':
      return new AppError(code, 'Session expired. Sign in again.', false);
    case 'REAUTH_REQUIRED':
      return new AppError(code, 'Sign in again to continue.', false);
    case 'PERMISSION_DENIED':
      return new AppError(code, copy.errors.permissionDenied, false);
    default:
      return new AppError('INTERNAL_ERROR', copy.errors.generic, true);
  }
}

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;

  const name = typeof error === 'object' && error !== null && 'name' in error ? String(error.name) : '';
  if (name === 'AbortError') {
    return new AppError('CLIENT_TIMEOUT', 'That took too long. Check your connection and try again.', true);
  }

  const code = codeOf(error);
  if (!code) return new AppError('INTERNAL_ERROR', copy.errors.generic, true);

  const worker = WORKER_CODES[code];
  if (worker) return new AppError(worker.code, worker.message, worker.retryable);

  const firebaseCode = FIREBASE_CODES[code];
  if (firebaseCode) return firebaseError(firebaseCode);

  return new AppError('INTERNAL_ERROR', copy.errors.generic, true);
}
