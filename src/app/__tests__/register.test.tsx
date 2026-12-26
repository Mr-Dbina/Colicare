import { fireEvent, render, screen } from '@testing-library/react-native';

import Register from '../register';

const mockRegister = jest.fn();
const mockDismissTo = jest.fn();

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 40, right: 0, bottom: 24, left: 0 }),
}));
jest.mock('expo-router', () => ({ useRouter: () => ({ dismissTo: mockDismissTo }) }));
jest.mock('@/lib/firebase', () => ({
  registerWithEmail: (...args: unknown[]) => mockRegister(...args),
}));

beforeEach(() => {
  mockRegister.mockReset();
  mockDismissTo.mockReset();
});

async function fillAndSubmit({
  name = ' Ana ',
  email = 'Ana@Example.com',
  password = 'password1',
  confirm = 'password1',
}) {
  await fireEvent.changeText(screen.getByLabelText('Name'), name);
  await fireEvent.changeText(screen.getByLabelText('Email'), email);
  await fireEvent.changeText(screen.getByLabelText('Password'), password);
  await fireEvent.changeText(screen.getByLabelText('Confirm password'), confirm);
  await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));
}

describe('create account screen', () => {
  it('registers with trimmed name and normalized email, then returns to the first screen', async () => {
    mockRegister.mockResolvedValue(undefined);
    await render(<Register />);
    await fillAndSubmit({});
    expect(mockRegister).toHaveBeenCalledWith('Ana', 'ana@example.com', 'password1');
    expect(mockDismissTo).toHaveBeenCalledWith('/');
  });

  it('shows every field error without calling Firebase', async () => {
    await render(<Register />);
    await fillAndSubmit({ name: '', email: 'nope', password: 'short', confirm: 'other' });
    expect(screen.getByText('Enter a name of 1 to 80 characters.')).toBeTruthy();
    expect(screen.getByText('Enter a valid email.')).toBeTruthy();
    expect(screen.getByText('Password must be 8 to 128 characters.')).toBeTruthy();
    expect(screen.getByText("Passwords don't match.")).toBeTruthy();
    expect(mockRegister).not.toHaveBeenCalled();
  });

  it('explains an email that is already used and offers log in with it', async () => {
    mockRegister.mockRejectedValue({ code: 'auth/email-already-in-use' });
    await render(<Register />);
    await fillAndSubmit({});
    expect(screen.getByText(/^An account already uses this email\./)).toBeTruthy();
    await fireEvent.press(screen.getByText('Log in with this email'));
    expect(mockDismissTo).toHaveBeenCalledWith({ pathname: '/', params: { email: 'ana@example.com' } });
  });

  it('shows a message when offline and stays on the screen', async () => {
    mockRegister.mockRejectedValue({ code: 'auth/network-request-failed' });
    await render(<Register />);
    await fillAndSubmit({});
    expect(screen.getByText("You're offline. Connect to the internet and try again.")).toBeTruthy();
    expect(mockDismissTo).not.toHaveBeenCalled();
  });
});
