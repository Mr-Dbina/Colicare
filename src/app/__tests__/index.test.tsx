import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { Text } from 'react-native';

import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';

import Index from '../index';

let mockEmitUser: (user: { email: string } | null) => void;
let mockParams: { email?: string } = {};
const mockPush = jest.fn();

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 40, right: 0, bottom: 24, left: 0 }),
}));
jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories cannot close over outer imports
  const { Text } = require('react-native');
  return {
    useLocalSearchParams: () => mockParams,
    useRouter: () => ({ push: mockPush }),
    Redirect: ({ href }: { href: string }) => <Text>{`to ${href}`}</Text>,
  };
});
jest.mock('@/features/auth/nativeGoogle', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories cannot close over outer imports
  const { AppError } = require('@/lib/errors');
  return {
    getIdToken: (signal: AbortSignal) =>
      new Promise((_resolve, reject) =>
        signal.addEventListener('abort', () => reject(new AppError('GOOGLE_CANCELLED', 'Sign-in cancelled.'))),
      ),
  };
});
jest.mock('@/lib/firebase', () => ({
  signInWithEmail: jest.fn(),
  signInWithGoogleIdToken: jest.fn(),
  loadProfile: () => new Promise(() => {}),
  hasUnsyncedWrites: async () => false,
  signOutAndClear: async () => {},
  watchUser: (onChange: typeof mockEmitUser) => {
    mockEmitUser = onChange;
    return () => {};
  },
}));

function LoseAccess() {
  const { signOut } = useAuth();
  return <Text onPress={() => void signOut('Access lost')}>lose</Text>;
}

const renderLogin = () =>
  render(
    <AuthProvider>
      <Index />
    </AuthProvider>,
  );

beforeEach(() => {
  mockParams = {};
  mockPush.mockReset();
});

describe('login screen', () => {
  it('shows the logo, wordmark, title and subtitle', async () => {
    await renderLogin();
    expect(screen.getByTestId('logo', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText('Colicare')).toHaveStyle({ fontFamily: 'Nunito_900Black', color: '#2A2524' });
    expect(screen.getByRole('header', { name: 'When’s my next shot?' })).toBeTruthy();
    expect(screen.getByText('Log in to see upcoming vaccines and every pet’s health history.')).toBeTruthy();
  });

  it('pads the content by the safe area', async () => {
    await renderLogin();
    expect(screen.getByTestId('auth-content')).toHaveStyle({ paddingTop: 52, paddingBottom: 40 });
  });

  it('marks the last record row ready only while signing in', async () => {
    const hidden = { includeHiddenElements: true };
    await renderLogin();
    await act(async () => mockEmitUser(null));
    expect(screen.getByText('Waiting', hidden)).toBeTruthy();
    await fireEvent.press(screen.getByText('Continue with Google'));
    expect(screen.getByText('Ready', hidden)).toBeTruthy();
    await fireEvent.press(screen.getByText('Cancel'));
    expect(screen.getByText('Waiting', hidden)).toBeTruthy();
  });

  it('hides sign-in until the saved session is known, then sends a signed-in user to Home', async () => {
    await renderLogin();
    expect(screen.queryByText('Continue with Google')).toBeNull();
    await act(async () => mockEmitUser({ email: 'a@example.com' }));
    expect(screen.getByText('to /home')).toBeTruthy();
    expect(screen.queryByText('Use email instead')).toBeNull();
  });

  it('explains a sign-out caused by lost access', async () => {
    await render(
      <AuthProvider>
        <LoseAccess />
        <Index />
      </AuthProvider>,
    );
    await act(async () => mockEmitUser({ email: 'a@example.com' }));
    await fireEvent.press(screen.getByText('lose'));
    expect(screen.getByRole('alert')).toHaveTextContent('Access lost');
  });

  it('toggles the email form', async () => {
    await renderLogin();
    await act(async () => mockEmitUser(null));
    expect(screen.queryByLabelText('Email')).toBeNull();
    await fireEvent.press(screen.getByText('Use email instead'));
    expect(screen.getByLabelText('Email')).toBeTruthy();
    await fireEvent.press(screen.getByText('Hide email'));
    expect(screen.queryByLabelText('Email')).toBeNull();
  });

  it('swaps the sample card for the email form, and the email link for Cancel', async () => {
    const hidden = { includeHiddenElements: true };
    await renderLogin();
    await act(async () => mockEmitUser(null));
    await fireEvent.press(screen.getByText('Continue with Google'));
    expect(screen.queryByText('Use email instead')).toBeNull();
    await fireEvent.press(screen.getByText('Cancel'));
    expect(screen.getByText('Pet health record', hidden)).toBeTruthy();
    await fireEvent.press(screen.getByText('Use email instead'));
    expect(screen.queryByText('Pet health record', hidden)).toBeNull();
  });

  it('opens create account', async () => {
    await renderLogin();
    await act(async () => mockEmitUser(null));
    await fireEvent.press(screen.getByText('Create an account'));
    expect(mockPush).toHaveBeenCalledWith('/register');
  });

  it('opens the form with the email passed back from create account', async () => {
    mockParams = { email: 'a@example.com' };
    await renderLogin();
    await act(async () => mockEmitUser(null));
    expect(screen.getByLabelText('Email').props.value).toBe('a@example.com');
  });

  it('does not show forgot password', async () => {
    await renderLogin();
    await act(async () => mockEmitUser(null));
    await fireEvent.press(screen.getByText('Use email instead'));
    expect(screen.queryByText('Forgot password?')).toBeNull();
  });
});
