import { render, screen } from '@testing-library/react-native';

import RootLayout from '../_layout';

const mockUseFonts = jest.fn();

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

  it('renders while fonts are still loading instead of blocking', async () => {
    mockUseFonts.mockReturnValue([false, null]);
    await render(<RootLayout />);
    expect(screen.getByTestId('stack')).toBeTruthy();
  });

  it('keeps rendering with the system font fallback when font loading fails', async () => {
    mockUseFonts.mockReturnValue([false, new Error('font load failed')]);
    await render(<RootLayout />);
    expect(screen.getByTestId('stack')).toBeTruthy();
  });
});
