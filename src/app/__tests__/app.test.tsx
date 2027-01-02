import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Reanimated from 'react-native-reanimated';

import { showToast } from '@/components/Toast';

import AppLayout from '../(app)/_layout';
import Dogs from '../(app)/(tabs)/dogs';

const mockPush = jest.fn();
const mockNavigate = jest.fn();
const mockSignOut = jest.fn();
const mockStack = jest.fn();
const mockSyncReminders = jest.fn();
let mockUser: { uid: string; email: string } | null;
let mockData: object;

jest.mock('@expo/vector-icons/Ionicons', () => 'Icon');
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 40, bottom: 24 }) }));
jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories cannot close over outer imports
  const { Text } = require('react-native');
  return {
    useRouter: () => ({ push: mockPush, navigate: mockNavigate }),
    Redirect: ({ href }: { href: string }) => <Text>{`to ${href}`}</Text>,
    Stack: ({ screenOptions }: { screenOptions: object }) => {
      mockStack(screenOptions);
      return <Text>app</Text>;
    },
  };
});
jest.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({
    user: mockUser,
    signOut: mockSignOut,
    profile: { displayName: 'Ana Cruz', remindersEnabled: true },
  }),
}));
jest.mock('@/features/records/DataProvider', () => ({
  DataProvider: ({ children }: { children: unknown }) => children,
  useData: () => mockData,
}));
jest.mock('@/lib/firebase', () => ({}));
jest.mock('@/features/reminders/scheduler', () => ({ syncReminders: (plans: unknown) => mockSyncReminders(plans) }));

jest.mock('@/features/widget/widget', () => ({ updateWidget: jest.fn() }));

beforeEach(() => {
  mockUser = { uid: 'ana', email: 'ana@example.com' };
  mockData = { pets: [], records: {}, permissionDenied: false };
  mockPush.mockReset();
  mockNavigate.mockReset();
  mockSignOut.mockReset().mockResolvedValue(undefined);
});

describe('signed-in layout', () => {
  it('sends a signed-out user to login', async () => {
    mockUser = null;
    await render(<AppLayout />);
    expect(screen.getByText('to /')).toBeTruthy();
    expect(screen.queryByText('app')).toBeNull();
  });

  it('signs out once, with a message, when access to a dog is lost', async () => {
    const { rerender } = await render(<AppLayout />);
    expect(mockSignOut).not.toHaveBeenCalled();
    mockSignOut.mockRejectedValue(new Error('busy'));
    mockData = { ...mockData, permissionDenied: true };
    await rerender(<AppLayout />);
    await rerender(<AppLayout />);
    expect(mockSignOut.mock.calls).toEqual([['You no longer have access to these records.']]);
  });
});

describe('toasts and motion', () => {
  it('shows a toast over the signed-in screens', async () => {
    await render(<AppLayout />);
    await act(async () => showToast('Saved'));
    expect(screen.getByText('Saved')).toBeTruthy();
  });

  it.each([
    [false, 'default'],
    [true, 'none'],
  ])('with reduced motion %p, screens change with animation %p', async (reduced, animation) => {
    jest.spyOn(Reanimated, 'useReducedMotion').mockReturnValue(reduced);
    await render(<AppLayout />);
    expect(mockStack).toHaveBeenLastCalledWith(expect.objectContaining({ animation }));
  });
});

describe('reminders', () => {
  it('are synced for a signed-in user', async () => {
    mockSyncReminders.mockReset();
    await render(<AppLayout />);
    expect(mockSyncReminders).toHaveBeenCalledWith([]);
  });
});

describe('Dogs', () => {
  it('shows the empty state', async () => {
    await render(<Dogs />);
    expect(screen.getByText('No pets yet')).toBeTruthy();
  });

  it('lists the dogs with how many furparents share them, and adds another', async () => {
    const dog = { coat: 'sky', sex: 'female', birthDate: null, breed: 'Aspin', photoDataUrl: null };
    mockData = {
      ...mockData,
      pets: [
        { ...dog, id: 'a', name: 'Papu', memberUids: ['ana', 'ben'] },
        { ...dog, id: 'b', name: 'Puma', memberUids: ['ana'] },
      ],
    };
    await render(<Dogs />);
    expect(screen.getByText('Papu')).toBeTruthy();
    expect(screen.getByText('2 of 2 furparents')).toBeTruthy();
    expect(screen.getByText('1 of 2 furparents')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /Puma/ }));
    expect(mockNavigate).toHaveBeenCalledWith({ pathname: '/pets/[petId]/records', params: { petId: 'b' } });
    await fireEvent.press(screen.getByRole('button', { name: 'Add pet' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Join with code' }));
    expect(mockPush.mock.calls).toEqual([['/pets/new'], ['/join']]);
  });
});
