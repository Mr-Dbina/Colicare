import { fireEvent, screen } from '@testing-library/react-native';

import { formatDate } from '@/lib/dates';

// Tests only. Picks a day in the calendar of a date field, by its label.
export async function pickDate(label: string, date: string) {
  const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
  const shown = screen.getByRole('button', { name: label }).props.accessibilityValue.text;
  const from = shown === 'Choose a date' ? new Date() : new Date(shown);
  const [year, month] = date.split('-').map(Number);
  let months = year * 12 + month - 1 - (from.getFullYear() * 12 + from.getMonth());
  const way = months < 0 ? 'Previous' : 'Next';
  await press(label);
  for (; Math.abs(months) >= 12; months -= Math.sign(months) * 12) await press(`${way} year`);
  for (; months !== 0; months -= Math.sign(months)) await press(`${way} month`);
  await press(formatDate(date));
  await press('OK');
}
