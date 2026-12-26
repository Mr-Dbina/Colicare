import { fireEvent, render, screen } from '@testing-library/react-native';

import { EmailSignIn } from '../EmailSignIn';

const mockSignIn = jest.fn();

jest.mock('@/lib/firebase', () => ({
  signInWithEmail: (...args: unknown[]) => mockSignIn(...args),
}));

beforeEach(() => mockSignIn.mockReset());

async function fillAndSubmit(email: string, password: string) {
  await fireEvent.changeText(screen.getByLabelText('Email'), email);
  await fireEvent.changeText(screen.getByLabelText('Password'), password);
  await fireEvent.press(screen.getByText('Log in'));
}

describe('EmailSignIn', () => {
  it('signs in once with the normalized email', async () => {
    mockSignIn.mockResolvedValue(undefined);
    await render(<EmailSignIn />);
    await fillAndSubmit(' Me@Example.com ', 'password1');
    expect(mockSignIn).toHaveBeenCalledTimes(1);
    expect(mockSignIn).toHaveBeenCalledWith('me@example.com', 'password1');
  });

  it('shows field errors and does not call Firebase for invalid input', async () => {
    await render(<EmailSignIn />);
    await fillAndSubmit('nope', 'short');
    expect(screen.getByText('Enter a valid email.')).toBeTruthy();
    expect(screen.getByText('Password must be 8 to 128 characters.')).toBeTruthy();
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it('keeps the email and clears the password after a wrong password', async () => {
    mockSignIn.mockRejectedValue({ code: 'auth/invalid-credential' });
    await render(<EmailSignIn />);
    await fillAndSubmit('me@example.com', 'password1');
    expect(screen.getByText(/^Email or password is incorrect\./)).toBeTruthy();
    expect(screen.getByLabelText('Email').props.value).toBe('me@example.com');
    expect(screen.getByLabelText('Password').props.value).toBe('');
    expect(screen.queryByText('Password must be 8 to 128 characters.')).toBeNull();
  });

  it('keeps the password and shows the sign-in message when offline', async () => {
    mockSignIn.mockRejectedValue({ code: 'auth/network-request-failed' });
    await render(<EmailSignIn />);
    await fillAndSubmit('me@example.com', 'password1');
    expect(screen.getByText("You're offline. Connect to sign in.")).toBeTruthy();
    expect(screen.getByLabelText('Password').props.value).toBe('password1');
  });

  it('shows and hides the password', async () => {
    await render(<EmailSignIn />);
    expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(true);
    await fireEvent.press(screen.getByText('Show'));
    expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(false);
    expect(screen.getByText('Hide')).toBeTruthy();
  });
});
