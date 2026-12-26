import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Keyboard, StyleSheet } from 'react-native';
import * as Reanimated from 'react-native-reanimated';

import { setTextScale } from '@/lib/testing/textScale';
import { colors } from '@/theme/tokens';

import { DialogHost, showDialog } from '../DialogHost';

const onConfirm = jest.fn();
const onCancel = jest.fn();
const show = (dialog: Parameters<typeof showDialog>[0]) => act(async () => showDialog(dialog));
const button = (name: string) => screen.getByRole('button', { name });
const ASK = { title: 'Delete this record?', body: 'It will be gone.', confirm: 'Delete record', onConfirm, onCancel };

beforeEach(() => {
  onConfirm.mockReset();
  onCancel.mockReset();
});
afterEach(() => {
  jest.restoreAllMocks();
  setTextScale(1);
});

it('shows a message with one OK button', async () => {
  await render(<DialogHost />);
  expect(screen.queryByRole('button')).toBeNull();
  await show({ title: "Papu wasn't saved", body: 'Try again.' });
  expect(screen.getByRole('header', { name: "Papu wasn't saved" })).toBeTruthy();
  expect(screen.getByText('Try again.')).toBeTruthy();
  expect(screen.getAllByRole('button')).toHaveLength(1);
  await fireEvent.press(button('OK'));
  expect(screen.queryByText("Papu wasn't saved")).toBeNull();
});

it('closes the keyboard, which would cover the dialog', async () => {
  const dismiss = jest.spyOn(Keyboard, 'dismiss');
  await render(<DialogHost />);
  await show(ASK);
  expect(dismiss).toHaveBeenCalled();
});

it('runs only the confirmed action, in the destructive color', async () => {
  await render(<DialogHost />);
  await show(ASK);
  expect(StyleSheet.flatten(button('Delete record').props.style).backgroundColor).toBe(colors.danger);
  await fireEvent.press(button('Delete record'));
  expect(onConfirm).toHaveBeenCalledTimes(1);
  expect(onCancel).not.toHaveBeenCalled();
  expect(screen.queryByText('Delete this record?')).toBeNull();
});

it.each([
  ['Cancel', () => fireEvent.press(button('Cancel'))],
  ['the Android back button', () => fireEvent(screen.getByText('Delete this record?'), 'requestClose')],
])('%s cancels', async (_way, cancel) => {
  await render(<DialogHost />);
  await show(ASK);
  await cancel();
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(onConfirm).not.toHaveBeenCalled();
  expect(screen.queryByText('Delete this record?')).toBeNull();
});

// Otherwise a late save error would replace the sign-out question, which then never gets its answer.
it('shows a second dialog after the first one is answered', async () => {
  await render(<DialogHost />);
  await show({ title: 'First' });
  await show(ASK);
  expect(screen.queryByText('Delete this record?')).toBeNull();
  await fireEvent.press(button('OK'));
  expect(screen.queryByText('First')).toBeNull();
  await fireEvent.press(button('Delete record'));
  expect(onConfirm).toHaveBeenCalledTimes(1);
});

it.each([
  [true, 'none'],
  [false, 'fade'],
])('with reduced motion %p the animation is "%s"', async (reduced, animation) => {
  jest.spyOn(Reanimated, 'useReducedMotion').mockReturnValue(reduced);
  await render(<DialogHost />);
  await show(ASK);
  expect(screen.getByTestId('dialog').props.animationType).toBe(animation);
});

it('never cuts off large text', async () => {
  setTextScale(2);
  await render(<DialogHost />);
  await show(ASK);
  for (const text of [ASK.title, ASK.body, ASK.confirm]) {
    expect(screen.getByText(text).props.numberOfLines).toBeUndefined();
  }
});
