import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { showToast, Toast } from '../Toast';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 40, bottom: 24 }) }));

const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
const show = (text: string) => act(async () => showToast(text));
const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

beforeEach(() => {
  jest.useFakeTimers();
  announce.mockReset();
});
afterEach(() => jest.useRealTimers());

it('shows a message for 2.5 seconds and announces it to screen readers', async () => {
  await render(<Toast />);
  expect(screen.queryByText('Saved')).toBeNull();
  await show('Saved');
  await wait(2400);
  expect(screen.getByText('Saved')).toBeTruthy();
  expect(announce.mock.calls).toEqual([['Saved']]);
  await wait(200);
  expect(screen.queryByText('Saved')).toBeNull();
});

it('gives a second message its full time, also with the same text', async () => {
  await render(<Toast />);
  await show('Deleted');
  await wait(2000);
  await show('Deleted');
  await wait(2000);
  expect(screen.getByText('Deleted')).toBeTruthy();
  await wait(600);
  expect(screen.queryByText('Deleted')).toBeNull();
});

it('lets taps through to the screen below, and never cuts off large text', async () => {
  await render(<Toast />);
  await show('Saved');
  expect(screen.getByTestId('toast').props.pointerEvents).toBe('none');
  expect(screen.getByText('Saved').props.numberOfLines).toBeUndefined();
});
