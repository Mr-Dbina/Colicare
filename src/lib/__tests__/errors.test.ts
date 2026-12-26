import { copy } from '../copy';
import { AppError, toAppError } from '../errors';

describe('toAppError', () => {
  it('maps wrong credentials to a generic message that does not reveal account existence', () => {
    for (const code of ['auth/invalid-credential', 'auth/wrong-password', 'auth/user-not-found']) {
      const error = toAppError({ code });
      expect(error.code).toBe('INVALID_CREDENTIALS');
      expect(error.message).toBe(copy.auth.signIn.invalid);
      expect(error.retryable).toBe(false);
    }
  });

  it('maps registration and validation auth errors', () => {
    expect(toAppError({ code: 'auth/email-already-in-use' })).toMatchObject({
      code: 'EMAIL_IN_USE',
      message: copy.auth.register.emailInUse,
    });
    expect(toAppError({ code: 'auth/invalid-email' })).toMatchObject({
      code: 'EMAIL_INVALID',
      message: copy.validation.email,
    });
    expect(toAppError({ code: 'auth/weak-password' })).toMatchObject({
      code: 'WEAK_PASSWORD',
      message: copy.validation.password,
    });
  });

  it('maps Google collision and retryable auth errors', () => {
    expect(toAppError({ code: 'auth/account-exists-with-different-credential' })).toMatchObject({
      code: 'GOOGLE_COLLISION',
      message: copy.auth.signIn.googleCollision,
    });
    expect(toAppError({ code: 'auth/network-request-failed' })).toMatchObject({
      code: 'OFFLINE',
      message: copy.errors.offlineForm,
      retryable: true,
    });
    expect(toAppError({ code: 'auth/too-many-requests' })).toMatchObject({
      code: 'RATE_LIMITED',
      message: copy.errors.tooMany,
      retryable: true,
    });
    expect(toAppError({ code: 'auth/user-disabled' })).toMatchObject({ code: 'UNAUTHORIZED', retryable: false });
    expect(toAppError({ code: 'auth/requires-recent-login' })).toMatchObject({ code: 'REAUTH_REQUIRED' });
  });

  it('explains a sign-in method that is off in Firebase', () => {
    expect(toAppError({ code: 'auth/operation-not-allowed' })).toMatchObject({
      code: 'PROVIDER_DISABLED',
      message: copy.auth.signIn.providerDisabled,
      retryable: false,
    });
  });

  it('maps Firestore permission and network errors', () => {
    expect(toAppError({ code: 'permission-denied' })).toMatchObject({
      code: 'PERMISSION_DENIED',
      message: copy.errors.permissionDenied,
      retryable: false,
    });
    expect(toAppError({ code: 'unavailable' })).toMatchObject({ code: 'OFFLINE', retryable: true });
  });

  it.each([
    'VALIDATION_ERROR',
    'UNAUTHORIZED',
    'PAYLOAD_TOO_LARGE',
    'NOT_FOUND',
    'INTERNAL_ERROR',
    'RATE_LIMITED',
    'CONFLICT',
    'GOOGLE_UNAVAILABLE',
  ])('maps Worker code %s to plain copy', (code) => {
    const mapped = toAppError({ code, message: 'raw worker text' });
    expect(mapped.code).toBe(code);
    expect(mapped.message).not.toBe('raw worker text');
    expect(mapped.message).not.toMatch(/[A-Z]{2,}_[A-Z]/);
  });

  it('never exposes raw error messages', () => {
    const raw = { code: 'auth/internal-error', message: 'Firebase: Error (auth/internal-error).' };
    const mapped = toAppError(raw);
    expect(mapped.code).toBe('INTERNAL_ERROR');
    expect(mapped.message).toBe(copy.errors.generic);
    expect(mapped.message).not.toContain('Firebase');
    expect(toAppError({ name: 'AbortError' })).toMatchObject({ code: 'CLIENT_TIMEOUT', retryable: true });
    expect(toAppError(new AppError('OFFLINE', 'custom')).message).toBe('custom');
    expect(toAppError(null)).toMatchObject({ code: 'INTERNAL_ERROR', message: copy.errors.generic });
    expect(toAppError('nope')).toMatchObject({ code: 'INTERNAL_ERROR' });
  });

  it('maps Google not-configured and unavailable to dedicated codes', () => {
    expect(toAppError({ code: 'GOOGLE_AUTH_NOT_CONFIGURED' })).toMatchObject({
      code: 'GOOGLE_NOT_CONFIGURED',
      message: copy.auth.signIn.googleNotSetUp,
      retryable: false,
    });
  });
});

it('reads the firestore/ prefix that React Native Firebase adds', () => {
  expect(toAppError({ code: 'firestore/permission-denied' }).code).toBe('PERMISSION_DENIED');
  expect(toAppError({ code: 'firestore/unavailable' }).code).toBe('OFFLINE');
});
