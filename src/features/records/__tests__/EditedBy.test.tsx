import { render, screen } from '@testing-library/react-native';

import type { Audit } from '@/lib/audit';

import { EditedBy } from '../EditedBy';

jest.mock('@/lib/firebase', () => ({}));

const at = (day: number) => ({ toMillis: () => new Date(2026, 5, day, 23).getTime() });
const show = (createdAt: object | null, updatedAt: object | null) =>
  render(<EditedBy record={{ createdAt, updatedAt, updatedByName: 'Ben' } as unknown as Audit} />);

it('names the last editor and the day', async () => {
  await show(at(1), at(9));
  expect(screen.getByText('Edited by Ben · Jun 9, 2026')).toBeTruthy();
});

// Offline, the time of an edit is unknown until the server confirms it.
it('leaves out the day of an edit that is still syncing', async () => {
  await show(at(1), null);
  expect(screen.getByText('Edited by Ben')).toBeTruthy();
});

it.each([
  ['never edited', at(1), at(1)],
  ['new and still syncing', null, null],
])('shows nothing for a record that is %s', async (_name, createdAt, updatedAt) => {
  await show(createdAt, updatedAt);
  expect(screen.queryByText(/Edited/)).toBeNull();
});
