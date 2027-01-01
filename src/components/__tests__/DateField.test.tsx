import { fireEvent, render, screen } from '@testing-library/react-native';
import { Keyboard, StyleSheet } from 'react-native';

import { pickDate } from '@/lib/testing/pickDate';

import { DateField } from '../DateField';

const onChange = jest.fn();

jest.mock('@expo/vector-icons/Ionicons', () => 'Icon');

const show = (value: string | null, more: object = {}) =>
  render(<DateField label="Birth date" value={value} max="2026-06-15" onChange={onChange} {...more} />);
const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) => fireEvent.press(button(name));

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 5, 15, 9) });
  onChange.mockReset();
});
afterEach(() => jest.useRealTimers());

describe('DateField calendar', () => {
  it('opens on the saved day and closes the keyboard', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    await show('2022-07-19');
    await press('Birth date');
    expect(dismiss).toHaveBeenCalled();
    expect(screen.getByRole('header', { name: 'Birth date' })).toBeTruthy();
    expect(screen.getByText('July')).toBeTruthy();
    expect(screen.getByText('2022')).toBeTruthy();
    expect(button('Jul 19, 2022')).toBeSelected();
    expect(button('Jul 18, 2022')).not.toBeSelected();
  });

  it('changes the date only after OK', async () => {
    await show('2022-07-19');
    await press('Birth date');
    await press('Jul 5, 2022');
    expect(button('Jul 5, 2022')).toBeSelected();
    expect(onChange).not.toHaveBeenCalled();
    await press('OK');
    expect(onChange.mock.calls).toEqual([['2022-07-05']]);
    expect(screen.queryByRole('button', { name: 'OK' })).toBeNull();
  });

  it.each([
    ['Cancel', () => press('Cancel')],
    ['the Android back button', () => fireEvent(button('OK'), 'requestClose')],
  ])('%s keeps the date, and the next opening starts from it', async (_way, cancel) => {
    await show('2022-07-19');
    await press('Birth date');
    await press('Jul 5, 2022');
    await cancel();
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'OK' })).toBeNull();
    await press('Birth date');
    expect(button('Jul 19, 2022')).toBeSelected();
  });

  it('starts on today when there is no date', async () => {
    await show(null);
    expect(screen.getByText('Choose a date')).toBeTruthy();
    await press('Birth date');
    expect(button('Jun 15, 2026')).toBeSelected();
  });

  it('puts each day under its weekday, with every day of the month once', async () => {
    await show('2024-02-10');
    await press('Birth date');
    // Feb 1, 2024 was a Thursday, so four cells stay empty before it.
    const cells = screen.getByTestId('days').children;
    expect(cells).toHaveLength(42);
    // Empty weeks keep their height, so the arrows never move.
    expect(StyleSheet.flatten(screen.getByTestId('days').props.children.at(-1).props.style).height).toBe(44);
    const texts = screen.getAllByRole('button', { name: /^Feb \d+, 2024$/ });
    expect(texts).toHaveLength(29);
    expect(cells.indexOf(button('Feb 1, 2024').parent!)).toBe(4);
  });

  it('moves by month and by year, across a year change', async () => {
    await show('2022-01-31');
    await press('Birth date');
    await press('Previous month');
    expect(screen.getByText('December')).toBeTruthy();
    expect(screen.getByText('2021')).toBeTruthy();
    await press('Next month');
    await press('Next month');
    expect(screen.getByText('February')).toBeTruthy();
    await press('Next year');
    await press('Feb 28, 2023');
    await press('OK');
    expect(onChange).toHaveBeenCalledWith('2023-02-28');
  });

  it('allows no day after the last or before the first allowed one', async () => {
    await show('2026-06-10', { min: '2026-05-20' });
    await press('Birth date');
    expect(button('Jun 15, 2026')).toBeEnabled();
    expect(button('Jun 16, 2026')).toBeDisabled();
    expect(button('Next month')).toBeDisabled();
    expect(button('Next year')).toBeDisabled();
    expect(button('Previous year')).toBeDisabled();
    await press('Previous month');
    expect(button('May 20, 2026')).toBeEnabled();
    expect(button('May 19, 2026')).toBeDisabled();
    expect(button('Previous month')).toBeDisabled();
  });

  // One year on from August 2025 would be past June 2026.
  it('stops at the last allowed month when a year step would pass it', async () => {
    await show('2025-08-10');
    await press('Birth date');
    await press('Next year');
    expect(screen.getByText('June')).toBeTruthy();
    expect(screen.getByText('2026')).toBeTruthy();
  });

  it('reaches a birth date years back', async () => {
    await show(null);
    await pickDate('Birth date', '2014-02-03');
    expect(onChange).toHaveBeenCalledWith('2014-02-03');
  });
});

describe('DateField', () => {
  it('clears a date, and offers that only when there is one', async () => {
    const { rerender } = await show('2022-07-19');
    await press('Clear birth date');
    expect(onChange).toHaveBeenCalledWith(null);
    await rerender(<DateField label="Birth date" value={null} max="2026-06-15" onChange={onChange} />);
    expect(screen.queryByRole('button', { name: 'Clear birth date' })).toBeNull();
  });

  it('does not offer to clear a required date', async () => {
    await render(<DateField required label="Done date" value="2022-07-19" onChange={onChange} />);
    expect(screen.queryByRole('button', { name: 'Clear done date' })).toBeNull();
  });

  it('shows an error and survives an unreadable date', async () => {
    await show('2022-13-40', { error: 'Enter a valid date.' });
    expect(screen.getByText('Enter a valid date.')).toBeTruthy();
    await press('Birth date');
    expect(button('Jun 15, 2026')).toBeSelected();
  });
});

describe('DateField time', () => {
  const showTime = (value: string | null) =>
    render(<DateField label="Time" mode="time" value={value} onChange={onChange} />);
  const field = (name: string) => screen.getByLabelText(name);

  it('opens on the saved time and returns HH:mm', async () => {
    await showTime('23:15');
    expect(button('Time')).toHaveTextContent(/11:15/);
    await press('Time');
    expect(field('Hour').props.value).toBe('11');
    expect(field('Minute').props.value).toBe('15');
    expect(button('PM')).toBeSelected();
    await fireEvent.changeText(field('Hour'), '7');
    await fireEvent.changeText(field('Minute'), '05');
    await press('AM');
    expect(button('AM')).toBeSelected();
    expect(onChange).not.toHaveBeenCalled();
    await press('OK');
    expect(onChange.mock.calls).toEqual([['07:05']]);
  });

  it.each([
    ['AM', '00:15'],
    ['PM', '12:15'],
  ])('reads and returns 12:15 %s as %s', async (half, time) => {
    await showTime(time);
    await press('Time');
    expect(field('Hour').props.value).toBe('12');
    expect(field('Minute').props.value).toBe('15');
    expect(button(half)).toBeSelected();
    await press('OK');
    expect(onChange).toHaveBeenCalledWith(time);
  });

  it('starts on the current time, and Cancel keeps it empty', async () => {
    await showTime(null);
    await press('Time');
    expect(field('Hour').props.value).toBe('09');
    expect(field('Minute').props.value).toBe('00');
    expect(button('AM')).toBeSelected();
    await press('Cancel');
    expect(onChange).not.toHaveBeenCalled();
  });
});
