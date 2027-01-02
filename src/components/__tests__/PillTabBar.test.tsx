import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { PillTabBar } from '../PillTabBar';

jest.mock('@expo/vector-icons/Ionicons', () => 'Icon');
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));
jest.mock('@/features/records/DataProvider', () => ({ useData: () => ({ pets: [] }) }));

const emitter = { emit: jest.fn(() => ({ defaultPrevented: false })) };
const navigateToTab = jest.fn();
const routes = ['home', 'dogs', 'records', 'settings'].map((name) => ({ key: name, name }));
const renderBar = () =>
  render(
    <PillTabBar
      {...({ state: { index: 0, routes }, emitter, navigateToTab } as unknown as ComponentProps<typeof PillTabBar>)}
    />,
  );

describe('tab bar', () => {
  it('marks the open tab and switches to another', async () => {
    await renderBar();
    expect(screen.getByRole('tab', { name: 'Home' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Pets' })).not.toBeSelected();
    await fireEvent.press(screen.getByRole('tab', { name: 'Settings' }));
    expect(navigateToTab).toHaveBeenCalledWith('settings');
  });

  it('opens and closes the Add sheet', async () => {
    await renderBar();
    expect(screen.queryByText('Preventive care')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Add record' }));
    expect(screen.getByText('Preventive care')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByText('Preventive care')).toBeNull();
  });
});
