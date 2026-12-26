import { fireEvent, render, screen } from '@testing-library/react-native';

import { AppError } from '@/lib/errors';

import { GoogleSignIn } from '../GoogleSignIn';

const mockGetToken = jest.fn();
const mockSignIn = jest.fn();

jest.mock('../nativeGoogle', () => ({ getIdToken: (signal: AbortSignal) => mockGetToken(signal) }));
jest.mock('@/lib/firebase', () => ({
  signInWithGoogleIdToken: (token: string) => mockSignIn(token),
}));

beforeEach(() => {
  mockGetToken.mockReset();
  mockSignIn.mockReset();
});

describe('GoogleSignIn', () => {
  it('signs in with the Google token', async () => {
    mockGetToken.mockResolvedValue('token');
    mockSignIn.mockResolvedValue(undefined);
    await render(<GoogleSignIn />);
    await fireEvent.press(screen.getByText('Continue with Google'));
    expect(mockSignIn).toHaveBeenCalledWith('token');
  });

  it('shows a mapped error', async () => {
    mockGetToken.mockRejectedValue(new AppError('OFFLINE', "You're offline. Connect to sign in."));
    await render(<GoogleSignIn />);
    await fireEvent.press(screen.getByText('Continue with Google'));
    expect(screen.getByText("You're offline. Connect to sign in.")).toBeTruthy();
  });

  it.each([
    ['GOOGLE_AUTH_NOT_CONFIGURED', 1],
    ['GOOGLE_UNAVAILABLE', 1],
    ['auth/account-exists-with-different-credential', 1],
    ['auth/network-request-failed', 0],
  ])('after %s asks for the email form %i times', async (code, times) => {
    const onUseEmail = jest.fn();
    mockGetToken.mockRejectedValue({ code });
    await render(<GoogleSignIn onUseEmail={onUseEmail} />);
    await fireEvent.press(screen.getByText('Continue with Google'));
    expect(onUseEmail).toHaveBeenCalledTimes(times);
  });

  it('turns Cancel off once Google has answered', async () => {
    mockGetToken.mockResolvedValue('token');
    mockSignIn.mockReturnValue(new Promise(() => {}));
    await render(<GoogleSignIn />);
    await fireEvent.press(screen.getByText('Continue with Google'));
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Signing in.' })).toBeDisabled();
  });

  it('cancels a pending sign-in and returns to idle', async () => {
    mockGetToken.mockImplementation(
      (signal: AbortSignal) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(new AppError('GOOGLE_CANCELLED', 'Sign-in cancelled.')));
        }),
    );
    await render(<GoogleSignIn />);
    await fireEvent.press(screen.getByText('Continue with Google'));
    expect(screen.getByText('Signing in.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Cancel'));
    expect(screen.queryByText('Cancel')).toBeNull();
    expect(screen.queryByText('Sign-in cancelled.')).toBeNull();
    expect(mockSignIn).not.toHaveBeenCalled();
  });
});
