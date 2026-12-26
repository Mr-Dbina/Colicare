import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AppState, Linking } from 'react-native';

import { DialogHost } from '@/components/DialogHost';

import Settings from '../(app)/(tabs)/settings';

const mockSignOut = jest.fn();
const mockUpdateProfile = jest.fn();
const mockAllowed = jest.fn();
const ANA = {
  uid: 'ana',
  displayName: 'Ana Cruz',
  email: 'ana@example.com',
  preferredUnit: 'kg',
  remindersEnabled: true,
};
let mockProfile: typeof ANA | undefined;
let mockProfileFailed: boolean;

jest.mock('@expo/vector-icons/Ionicons', () => 'Icon');
jest.mock('expo-router', () => ({ useRouter: () => ({}) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 40, bottom: 24 }) }));
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '1.2.3' } } }));
jest.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({
    user: { uid: 'ana', email: 'ana@example.com' },
    profile: mockProfile,
    profileFailed: mockProfileFailed,
    signOut: mockSignOut,
    updateProfile: mockUpdateProfile,
  }),
}));
jest.mock('@/features/records/DataProvider', () => ({ useData: () => ({ offline: false }) }));
jest.mock('@/lib/firebase', () => ({}));
jest.mock('@/features/reminders/scheduler', () => ({ remindersAllowed: () => mockAllowed() }));

const BLOCKED = 'Allow notifications in phone settings to get due-date reminders.';
const press = (name: string) => act(async () => fireEvent.press(screen.getByRole('button', { name })));
const typeName = (text: string) => fireEvent.changeText(screen.getByLabelText('Your name'), text);

beforeEach(() => {
  mockProfile = ANA;
  mockProfileFailed = false;
  mockSignOut.mockReset().mockResolvedValue(undefined);
  // Like the real one, which shows a change at once.
  mockUpdateProfile.mockReset().mockImplementation((changes) => {
    mockProfile = { ...ANA, ...changes };
  });
  mockAllowed.mockReset().mockResolvedValue(true);
});
afterEach(() => jest.restoreAllMocks());

it('shows the account and app version, and signs out', async () => {
  await render(<Settings />);
  expect(screen.getByDisplayValue('Ana Cruz')).toBeTruthy();
  expect(screen.getByText('ana@example.com')).toBeTruthy();
  expect(screen.getByText('Colicare 1.2.3')).toBeTruthy();
  await press('Sign out');
  expect(mockSignOut).toHaveBeenCalledWith();
});

it('keeps sign-out but hides the preferences while there is no profile', async () => {
  mockProfile = undefined;
  await render(<Settings />);
  expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy();
  expect(screen.queryByLabelText('Your name')).toBeNull();
  expect(screen.queryByRole('switch')).toBeNull();
  expect(screen.getByLabelText('Loading')).toBeTruthy();
});

it('does not look like it is loading when the profile failed', async () => {
  mockProfile = undefined;
  mockProfileFailed = true;
  await render(<Settings />);
  expect(screen.queryByLabelText('Loading')).toBeNull();
  expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
});

describe('name', () => {
  it('offers Save only after a change, saves it trimmed, and says who still sees the old one', async () => {
    const { rerender } = await render(<Settings />);
    expect(screen.queryByRole('button', { name: 'Save name' })).toBeNull();
    await typeName('  Ana Reyes ');
    await press('Save name');
    await rerender(<Settings />);
    expect(mockUpdateProfile.mock.calls).toEqual([[{ displayName: 'Ana Reyes' }]]);
    expect(screen.getByDisplayValue('Ana Reyes')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save name' })).toBeNull();
    expect(screen.getByText(/^Name saved\. .*old name/)).toBeTruthy();
  });

  it('offers Save again when the server refuses the name', async () => {
    const { rerender } = await render(<Settings />);
    await typeName('Ana Reyes');
    await press('Save name');
    mockProfile = { ...ANA };
    await rerender(<Settings />);
    expect(screen.queryByText(/^Name saved/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Save name' })).toBeTruthy();
  });

  it.each(['   ', 'x'.repeat(81)])('refuses %p', async (name) => {
    await render(<Settings />);
    await typeName(name);
    await press('Save name');
    expect(screen.getByText('Enter a name of 1 to 80 characters.')).toBeTruthy();
    expect(mockUpdateProfile).not.toHaveBeenCalled();
  });
});

it('changes the weight unit', async () => {
  await render(<Settings />);
  expect(screen.getByRole('radio', { name: 'kg' })).toBeChecked();
  await fireEvent.press(screen.getByRole('radio', { name: 'lb' }));
  expect(mockUpdateProfile.mock.calls).toEqual([[{ preferredUnit: 'lb' }]]);
});

describe('reminders', () => {
  it('turns off and on', async () => {
    const { rerender } = await render(<Settings />);
    await fireEvent(screen.getByRole('switch', { name: 'Reminders' }), 'valueChange', false);
    mockProfile = { ...ANA, remindersEnabled: false };
    await rerender(<Settings />);
    expect(screen.getByRole('switch', { name: 'Reminders' }).props.value).toBe(false);
    await fireEvent(screen.getByRole('switch', { name: 'Reminders' }), 'valueChange', true);
    expect(mockUpdateProfile.mock.calls).toEqual([[{ remindersEnabled: false }], [{ remindersEnabled: true }]]);
  });

  it('shows no note when notifications are allowed', async () => {
    await render(<Settings />);
    expect(screen.queryByText(BLOCKED)).toBeNull();
  });

  it('shows no note while reminders are off', async () => {
    mockAllowed.mockResolvedValue(false);
    mockProfile = { ...ANA, remindersEnabled: false };
    await render(<Settings />);
    expect(screen.queryByText(BLOCKED)).toBeNull();
  });

  it('opens the phone settings when blocked, and drops the note after returning with permission', async () => {
    const listen = jest.spyOn(AppState, 'addEventListener');
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
    mockAllowed.mockResolvedValue(false);
    await render(<Settings />);
    expect(screen.getByText(BLOCKED)).toBeTruthy();
    await press('Open phone settings');
    expect(open).toHaveBeenCalledTimes(1);
    mockAllowed.mockResolvedValue(true);
    await act(async () => listen.mock.calls.forEach(([, handler]) => (handler as (state: string) => void)('active')));
    expect(screen.queryByText(BLOCKED)).toBeNull();
  });

  it('says so when the phone settings cannot be opened', async () => {
    jest.spyOn(Linking, 'openSettings').mockRejectedValue(new Error('none'));
    mockAllowed.mockResolvedValue(false);
    await render(
      <>
        <Settings />
        <DialogHost />
      </>,
    );
    await press('Open phone settings');
    expect(screen.getByText('Something went wrong. Please try again.')).toBeTruthy();
  });
});
