import { act, fireEvent, screen } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';

import TabsLayout from '../(app)/(tabs)/_layout';
import Home from '../(app)/(tabs)/home';
import Join from '../(app)/join';

jest.mock('@expo/vector-icons/Ionicons', () => 'Icon');
jest.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ profile: { uid: 'ana', displayName: 'Ana', email: 'ana@example.com' } }),
}));
jest.mock('@/features/records/DataProvider', () => ({ useData: () => ({ pets: [], records: {} }) }));
jest.mock('@/lib/firebase', () => ({}));
jest.mock('@/features/owners/invites', () => ({ redeemInvite: () => Promise.resolve('Papu') }));

// Uses the real router: the message must reach the Home tab that is already open, and must not come back.
it('shows a joined dog on Home until another tab is opened', async () => {
  await renderRouter(
    {
      _layout: () => <Stack />,
      '(tabs)/_layout': TabsLayout,
      '(tabs)/home': Home,
      '(tabs)/dogs': () => null,
      '(tabs)/records': () => null,
      '(tabs)/settings': () => null,
      join: Join,
    },
    { initialUrl: '/home' },
  );
  await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Join with code' })));
  await fireEvent.changeText(screen.getByLabelText('Invite code'), 'ABCD2345KJ');
  await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Join' })));
  expect(screen).toHavePathname('/home');
  expect(screen.getByText('You joined Papu.')).toBeTruthy();

  await act(async () => fireEvent.press(screen.getByRole('tab', { name: 'Dogs' })));
  expect(screen).toHavePathname('/dogs');
  await act(async () => fireEvent.press(screen.getByRole('tab', { name: 'Home' })));
  expect(screen).toHavePathname('/home');
  expect(screen.queryByText('You joined Papu.')).toBeNull();
});
