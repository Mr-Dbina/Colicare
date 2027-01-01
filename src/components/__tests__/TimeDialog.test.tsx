import { fireEvent, render, screen } from '@testing-library/react-native';
import * as ReactNative from 'react-native';
import { StyleSheet } from 'react-native';

import { darkColors } from '@/theme/tokens';

import { TimeDialog } from '../TimeDialog';

const onPick = jest.fn();
const onCancel = jest.fn();

const show = (value = '09:30') => render(<TimeDialog title="Time" value={value} onPick={onPick} onCancel={onCancel} />);
const field = (name: string) => screen.getByLabelText(name);
const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) => fireEvent.press(button(name));
const type = (name: string, text: string) => fireEvent.changeText(field(name), text);

beforeEach(() => {
  onPick.mockReset();
  onCancel.mockReset();
});

it('shows only numeric values and the AM/PM labels, with no visible field labels', async () => {
  await show();
  expect(screen.getByRole('header', { name: 'Time' })).toBeTruthy();
  for (const hidden of ['Hour', 'Minute', 'Period', 'HH', 'MM']) {
    expect(screen.queryByText(hidden)).toBeNull();
  }
  for (const name of ['Hour', 'Minute']) {
    expect(field(name).props.placeholder).toBeUndefined();
    expect(field(name).props.keyboardType).toBe('number-pad');
    expect(field(name).props.inputMode).toBe('numeric');
  }
  expect(field('Hour').props.value).toBe('09');
  expect(field('Minute').props.value).toBe('30');
  expect(button('AM')).toBeSelected();
});

it.each(['0', '00', '13', '99', '12a', '-1', '1.5', '123', ' '])(
  'hour rejects %p and keeps the last valid value',
  async (text) => {
    await show();
    await type('Hour', text);
    expect(field('Hour').props.value).toBe('09');
  },
);

it.each(['1', '01', '7', '09', '12'])('hour accepts %p', async (text) => {
  await show();
  await type('Hour', text);
  expect(field('Hour').props.value).toBe(text);
  expect(button('OK')).toBeEnabled();
});

it.each(['0', '00', '60', '99', '15a', '1.5', '123', '-1', ' '])(
  'minute rejects %p and keeps the last valid value',
  async (text) => {
    await show();
    await type('Minute', text);
    expect(field('Minute').props.value).toBe('30');
  },
);

it.each(['01', '02', '05', '09', '5', '10', '20', '30', '40', '50', '59'])('minute accepts %p', async (text) => {
  await show();
  await type('Minute', text);
  expect(field('Minute').props.value).toBe(text);
});

it('pads single digits on blur and keeps two-digit values', async () => {
  await show();
  await type('Hour', '7');
  await fireEvent(field('Hour'), 'blur');
  await type('Minute', '5');
  await fireEvent(field('Minute'), 'blur');
  expect(field('Hour').props.value).toBe('07');
  expect(field('Minute').props.value).toBe('05');
  await press('OK');
  expect(onPick).toHaveBeenCalledWith('07:05');
});

it('disables OK while a field is empty and restores the last valid value on blur', async () => {
  await show();
  await type('Hour', '');
  expect(field('Hour').props.value).toBe('');
  expect(button('OK')).toBeDisabled();
  await fireEvent(field('Hour'), 'blur');
  expect(field('Hour').props.value).toBe('09');
  expect(button('OK')).toBeEnabled();
});

it('changes AM/PM without resetting hour or minute, and saves 24-hour time', async () => {
  await show('23:15');
  await type('Hour', '7');
  await type('Minute', '05');
  await press('AM');
  expect(field('Hour').props.value).toBe('7');
  expect(field('Minute').props.value).toBe('05');
  expect(button('AM')).toBeSelected();
  expect(button('PM')).not.toBeSelected();
  await press('OK');
  expect(onPick).toHaveBeenCalledWith('07:05');

  onPick.mockReset();
  await press('PM');
  await press('OK');
  expect(onPick).toHaveBeenCalledWith('19:05');
});

it('keeps the saved 00 minute until a new minute is chosen', async () => {
  await show('09:00');
  expect(field('Minute').props.value).toBe('00');
  expect(button('OK')).toBeEnabled();
  await type('Minute', '0');
  expect(field('Minute').props.value).toBe('00');
  await press('OK');
  expect(onPick).toHaveBeenCalledWith('09:00');

  onPick.mockReset();
  await type('Minute', '5');
  await type('Minute', '00');
  expect(field('Minute').props.value).toBe('5');
  expect(button('OK')).toBeEnabled();
});

it('draws an outer focus ring on the focused box', async () => {
  await show();
  await fireEvent(field('Hour'), 'focus');
  const style = StyleSheet.flatten(screen.getByLabelText('Hour').parent?.props.style);
  expect(style.outlineWidth).toBe(3);
  expect(style.outlineOffset).toBe(2);
  const row = StyleSheet.flatten(screen.getByLabelText('Hour').parent?.parent?.props.style);
  expect(row.paddingVertical).toBeGreaterThanOrEqual(style.outlineWidth + style.outlineOffset);
});

it('uses the dark palette for the card, active pill and buttons in dark mode', async () => {
  const scheme = jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('dark');
  try {
    await show();
    const card = StyleSheet.flatten(screen.getByRole('header', { name: 'Time' }).parent?.props.style);
    expect(card.backgroundColor).toBe(darkColors.surface);
    expect(StyleSheet.flatten(button('AM').props.style).backgroundColor).toBe(darkColors.primary);
    expect(StyleSheet.flatten(button('AM').props.style).backgroundColor).not.toBe(darkColors.surface);
    expect(StyleSheet.flatten(button('OK').props.style).backgroundColor).toBe(darkColors.primary);
    expect(StyleSheet.flatten(button('Cancel').props.style).backgroundColor).toBe(darkColors.surface2);
  } finally {
    scheme.mockRestore();
  }
});
