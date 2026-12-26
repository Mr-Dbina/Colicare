import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { DialogHost } from '@/components/DialogHost';
import { AuthProvider, useAuth } from '../AuthProvider';
import { SignedIn } from '../SignedIn';

type MockUser = { uid: string; email: string };
let mockEmitUser: (user: MockUser | null) => void;
const mockLoadProfile = jest.fn();
const mockHasUnsyncedWrites = jest.fn();
const mockSignOutAndClear = jest.fn();
const mockSaveProfile = jest.fn();

jest.mock('@/lib/firebase', () => ({
  watchUser: (onChange: typeof mockEmitUser) => {
    mockEmitUser = onChange;
    return () => {};
  },
  loadProfile: (...args: unknown[]) => mockLoadProfile(...args),
  hasUnsyncedWrites: () => mockHasUnsyncedWrites(),
  signOutAndClear: () => mockSignOutAndClear(),
}));

jest.mock('../profile', () => ({ saveProfile: (...args: unknown[]) => mockSaveProfile(...args) }));

const ANA = { uid: 'ana', email: 'ana@example.com' };
const BEN = { uid: 'ben', email: 'ben@example.com' };

function Name() {
  return <Text testID="name">{useAuth().profile?.displayName ?? 'none'}</Text>;
}

async function renderSignedIn() {
  await render(
    <AuthProvider>
      <SignedIn />
      <Name />
      <DialogHost />
    </AuthProvider>,
  );
  await act(async () => mockEmitUser(ANA));
}

const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
const pressSignOut = () => fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));

beforeEach(() => {
  jest.useFakeTimers();
  mockLoadProfile.mockReset().mockResolvedValue({ displayName: 'Ana' });
  mockHasUnsyncedWrites.mockReset().mockResolvedValue(false);
  mockSignOutAndClear.mockReset().mockImplementation(async () => mockEmitUser(null));
});
afterEach(() => jest.useRealTimers());

describe('profile', () => {
  it('loads for the signed-in user and clears on sign-out', async () => {
    await renderSignedIn();
    expect(mockLoadProfile).toHaveBeenCalledWith(ANA);
    expect(screen.getByTestId('name')).toHaveTextContent('Ana');
    await act(async () => mockEmitUser(null));
    expect(screen.getByTestId('name')).toHaveTextContent('none');
  });

  it('retries after 300 and 700 ms before showing an error, then on request', async () => {
    mockLoadProfile.mockRejectedValue({ code: 'firestore/permission-denied' });
    await renderSignedIn();
    await wait(300);
    expect(screen.queryByText("Couldn't load your profile.")).toBeNull();
    await wait(700);
    expect(mockLoadProfile).toHaveBeenCalledTimes(3);
    expect(screen.getByText("Couldn't load your profile.")).toBeTruthy();
    mockLoadProfile.mockResolvedValue({ displayName: 'Ana' });
    await fireEvent.press(screen.getByText('Retry'));
    expect(screen.getByTestId('name')).toHaveTextContent('Ana');
    expect(screen.queryByText("Couldn't load your profile.")).toBeNull();
  });

  it('ignores a slow profile that belongs to the previous account', async () => {
    let finishAna = (_profile: unknown) => {};
    mockLoadProfile.mockReturnValueOnce(new Promise((resolve) => (finishAna = resolve)));
    await renderSignedIn();
    mockLoadProfile.mockResolvedValue({ displayName: 'Ben' });
    await act(async () => mockEmitUser(BEN));
    await act(async () => finishAna({ displayName: 'Ana' }));
    expect(screen.getByTestId('name')).toHaveTextContent('Ben');
  });
});

describe('profile changes', () => {
  function Edit() {
    const { profile, updateProfile } = useAuth();
    return (
      <>
        <Text testID="unit">{`${profile?.displayName} ${profile?.preferredUnit}`}</Text>
        <Text
          onPress={() => {
            updateProfile({ preferredUnit: 'lb' });
            updateProfile({ displayName: 'Ana Reyes' });
          }}
        >
          Edit
        </Text>
      </>
    );
  }
  const renderEdit = async () => {
    mockLoadProfile.mockResolvedValue({ displayName: 'Ana', preferredUnit: 'kg' });
    await render(
      <AuthProvider>
        <Edit />
        <SignedIn />
        <DialogHost />
      </AuthProvider>,
    );
    await act(async () => mockEmitUser(ANA));
  };
  beforeEach(() => mockSaveProfile.mockReset().mockReturnValue(new Promise(() => {})));

  it('show at once without waiting for the server, and keep each other', async () => {
    await renderEdit();
    await fireEvent.press(screen.getByText('Edit'));
    expect(screen.getByTestId('unit')).toHaveTextContent('Ana Reyes lb');
    expect(mockSaveProfile.mock.calls).toEqual([
      ['ana', { preferredUnit: 'lb' }],
      ['ana', { displayName: 'Ana Reyes' }],
    ]);
    expect(mockLoadProfile).toHaveBeenCalledTimes(1);
  });

  it('go back to the saved profile, with an alert, when the server refuses them', async () => {
    await renderEdit();
    mockSaveProfile.mockReturnValueOnce(Promise.resolve()).mockRejectedValueOnce(new Error('denied'));
    await act(async () => fireEvent.press(screen.getByText('Edit')));
    expect(screen.getByRole('header', { name: "Your settings weren't saved" })).toBeTruthy();
    expect(screen.getByTestId('unit')).toHaveTextContent('Ana kg');
  });

  // A write during cleanup would reopen Firestore and block clearing its cache.
  it('are ignored while signing out', async () => {
    mockSignOutAndClear.mockReturnValue(new Promise(() => {}));
    await renderEdit();
    await pressSignOut();
    await fireEvent.press(screen.getByText('Edit'));
    expect(mockSaveProfile).not.toHaveBeenCalled();
  });
});

describe('sign-out notice', () => {
  function Leave() {
    const { notice, signOut } = useAuth();
    return (
      <>
        <Text testID="notice">{notice ?? 'none'}</Text>
        <Text onPress={() => void signOut('Access lost')}>Leave</Text>
      </>
    );
  }

  it('is shown after the sign-out and gone after the next sign-in', async () => {
    await render(
      <AuthProvider>
        <Leave />
      </AuthProvider>,
    );
    await act(async () => mockEmitUser(ANA));
    expect(screen.getByTestId('notice')).toHaveTextContent('none');
    await fireEvent.press(screen.getByText('Leave'));
    expect(mockSignOutAndClear).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('notice')).toHaveTextContent('Access lost');
    await act(async () => mockEmitUser(BEN));
    expect(screen.getByTestId('notice')).toHaveTextContent('none');
  });
});

describe('sign-out', () => {
  it('signs out without a warning when everything is synced', async () => {
    await renderSignedIn();
    await pressSignOut();
    expect(screen.queryByText('Sign out anyway?')).toBeNull();
    expect(mockSignOutAndClear).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('ana@example.com')).toBeNull();
  });

  it('warns about unsynced changes, and Cancel keeps the session', async () => {
    mockHasUnsyncedWrites.mockResolvedValue(true);
    await renderSignedIn();
    await pressSignOut();
    expect(screen.getByRole('header', { name: 'Sign out anyway?' })).toBeTruthy();
    expect(screen.getByText("Some changes haven't synced yet. They may be lost.")).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(mockSignOutAndClear).not.toHaveBeenCalled();
    expect(screen.getByText('ana@example.com')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeEnabled();
  });

  it('signs out after the warning is confirmed', async () => {
    mockHasUnsyncedWrites.mockResolvedValue(true);
    await renderSignedIn();
    await pressSignOut();
    // The screen's own Sign out button comes first.
    await fireEvent.press(screen.getAllByRole('button', { name: 'Sign out' }).at(-1)!);
    expect(mockSignOutAndClear).toHaveBeenCalledTimes(1);
  });

  it('does not read the profile again during cleanup', async () => {
    mockLoadProfile.mockRejectedValue(new Error('offline'));
    mockSignOutAndClear.mockReturnValue(new Promise(() => {}));
    await renderSignedIn();
    await pressSignOut();
    await wait(2000);
    expect(mockLoadProfile).toHaveBeenCalledTimes(1);
  });

  it('does not read the profile after sign-out when Firebase reports it late', async () => {
    mockSignOutAndClear.mockImplementation(() => new Promise((resolve) => setTimeout(resolve, 100)));
    await renderSignedIn();
    await pressSignOut();
    await wait(2000);
    expect(mockLoadProfile).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('ana@example.com')).toBeNull();
  });

  it('shows an error and stays signed in when sign-out fails', async () => {
    mockSignOutAndClear.mockRejectedValue(new Error('busy'));
    await renderSignedIn();
    await pressSignOut();
    expect(screen.getByText('Something went wrong. Please try again.')).toBeTruthy();
    expect(screen.getByText('ana@example.com')).toBeTruthy();
  });
});
