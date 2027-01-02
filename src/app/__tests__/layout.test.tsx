import { act, render, screen } from '@testing-library/react-native';

import { showDialog } from '@/components/DialogHost';

import RootLayout from '../_layout';

const mockUseFonts = jest.fn();
const mockCancelReminders = jest.fn();
const mockUpdateWidget = jest.fn();
let mockUser: object | null | undefined = null;

jest.mock('@expo-google-fonts/nunito', () => ({
  Nunito_500Medium: 'font-500',
  Nunito_700Bold: 'font-700',
  Nunito_900Black: 'font-900',
  useFonts: (...args: unknown[]) => mockUseFonts(...args),
}));

jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories cannot close over outer imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.mock factories cannot close over outer imports
  const { View } = require('react-native');
  const Stack = () => React.createElement(View, { testID: 'stack' });
  return { Stack };
});

jest.mock('@/features/auth/AuthProvider', () => ({
  AuthProvider: ({ children }: { children: unknown }) => children,
  useAuth: () => ({ user: mockUser }),
}));

jest.mock('@/features/reminders/scheduler', () => ({ cancelReminders: () => mockCancelReminders() }));

jest.mock('@/features/widget/widget', () => ({ updateWidget: (state: unknown) => mockUpdateWidget(state) }));

describe('RootLayout font loading', () => {
  beforeEach(() => {
    mockUseFonts.mockReset();
  });

  it('requests Nunito 500, 700 and 900', async () => {
    mockUseFonts.mockReturnValue([true, null]);
    await render(<RootLayout />);
    expect(mockUseFonts).toHaveBeenCalledWith({
      Nunito_500Medium: 'font-500',
      Nunito_700Bold: 'font-700',
      Nunito_900Black: 'font-900',
    });
  });

  // Android measures text once. Text drawn before Nunito loads keeps the narrower system-font width and gets cut off.
  it('waits for the fonts before drawing text, then renders', async () => {
    mockUseFonts.mockReturnValue([false, null]);
    const { rerender } = await render(<RootLayout />);
    expect(screen.queryByTestId('stack')).toBeNull();
    mockUseFonts.mockReturnValue([true, null]);
    await rerender(<RootLayout />);
    expect(screen.getByTestId('stack')).toBeTruthy();
  });

  // Otherwise the login screen flashes on every launch of a signed-in user.
  it('shows nothing until the saved session is known', async () => {
    mockUseFonts.mockReturnValue([true, null]);
    mockUser = undefined;
    const { rerender } = await render(<RootLayout />);
    expect(screen.queryByTestId('stack')).toBeNull();
    mockUser = null;
    await rerender(<RootLayout />);
    expect(screen.getByTestId('stack')).toBeTruthy();
  });

  it('stops waiting after 3 seconds so slow fonts never block login', async () => {
    jest.useFakeTimers();
    try {
      mockUseFonts.mockReturnValue([false, null]);
      await render(<RootLayout />);
      await act(async () => jest.advanceTimersByTime(2999));
      expect(screen.queryByTestId('stack')).toBeNull();
      await act(async () => jest.advanceTimersByTime(1));
      expect(screen.getByTestId('stack')).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });

  it('keeps rendering with the system font fallback when font loading fails', async () => {
    mockUseFonts.mockReturnValue([false, new Error('font load failed')]);
    await render(<RootLayout />);
    expect(screen.getByTestId('stack')).toBeTruthy();
  });
});

it('shows dialogs above every screen', async () => {
  mockUseFonts.mockReturnValue([true, null]);
  await render(<RootLayout />);
  await act(async () => showDialog({ title: "Papu wasn't saved" }));
  expect(screen.getByRole('header', { name: "Papu wasn't saved" })).toBeTruthy();
});

describe('reminders and the widget', () => {
  it('clears them on sign-out, never while the session is loading or signed in', async () => {
    mockUseFonts.mockReturnValue([true, null]);
    mockCancelReminders.mockReset();
    mockUpdateWidget.mockReset();
    mockUser = undefined;
    const { rerender } = await render(<RootLayout />);
    mockUser = { uid: 'ana' };
    await rerender(<RootLayout />);
    expect(mockCancelReminders).not.toHaveBeenCalled();
    expect(mockUpdateWidget).not.toHaveBeenCalled();
    mockUser = null;
    await rerender(<RootLayout />);
    expect(mockCancelReminders).toHaveBeenCalledTimes(1);
    expect(mockUpdateWidget.mock.calls).toEqual([['signedOut']]);
  });
});
