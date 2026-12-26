import { act, render } from '@testing-library/react-native';
import { AppState } from 'react-native';

import type { useData } from '@/features/records/DataProvider';

import { ReminderSync } from '../ReminderSync';

const mockSync = jest.fn();
let mockData: Partial<ReturnType<typeof useData>>;
jest.mock('../scheduler', () => ({ syncReminders: (plans: unknown) => mockSync(plans) }));
jest.mock('@/features/records/DataProvider', () => ({ useData: () => mockData }));
jest.mock('@/lib/firebase', () => ({}));
let mockProfile: { remindersEnabled: boolean } | undefined;
jest.mock('@/features/auth/AuthProvider', () => ({ useAuth: () => ({ profile: mockProfile }) }));

const at = { toMillis: () => 1 };
const LUCA = { id: 'luca', name: 'Luca' };
const PUMA = { id: 'puma', name: 'Puma' };
const EMPTY = { members: [], preventive: [], visits: [], labs: [], weights: [] };
const due = (nextDueDate: string) => ({
  ...EMPTY,
  preventive: [{ id: 'd', type: 'deworming', name: null, doneDate: '2026-09-27', nextDueDate, createdAt: at }],
});
const groom = (nextGroomDate: string) => ({
  ...EMPTY,
  visits: [{ id: 'g', kind: 'grooming', date: '2026-12-01', nextGroomDate, createdAt: at, updatedAt: at }],
});
const set = (pets: unknown, records: object = {}) => {
  mockData = { pets, records } as never;
};
const plannedIds = () => mockSync.mock.calls.map(([plans]) => plans.map(({ id }: { id: string }) => id));

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 26, 12) });
  mockSync.mockReset();
  mockProfile = { remindersEnabled: true };
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('ReminderSync', () => {
  it('waits until every dog has loaded, so a half-loaded start cancels nothing', async () => {
    set(undefined);
    const { rerender } = await render(<ReminderSync />);
    set([LUCA, PUMA], { luca: due('2026-12-27') });
    await rerender(<ReminderSync />);
    expect(mockSync).not.toHaveBeenCalled();
    set([LUCA, PUMA], { luca: due('2026-12-27'), puma: groom('2027-01-05') });
    await rerender(<ReminderSync />);
    expect(plannedIds()).toEqual([['due_luca_deworming', 'due_puma_groom']]);
  });

  it('plans again when a date changes or a record is deleted, but not for a snapshot without changes', async () => {
    set([LUCA], { luca: due('2026-12-27') });
    const { rerender } = await render(<ReminderSync />);
    set([LUCA], { luca: due('2026-12-27') });
    await rerender(<ReminderSync />);
    expect(mockSync).toHaveBeenCalledTimes(1);
    set([LUCA], { luca: due('2027-03-27') });
    await rerender(<ReminderSync />);
    set([LUCA], { luca: EMPTY });
    await rerender(<ReminderSync />);
    expect(mockSync).toHaveBeenCalledTimes(3);
    expect(mockSync.mock.calls[1][0][0].at).toEqual(new Date(2027, 2, 27, 9));
    expect(mockSync.mock.calls[2][0]).toEqual([]);
  });

  it('cancels everything when switched off, and plans it again when switched on', async () => {
    set([LUCA], { luca: due('2026-12-27') });
    const { rerender } = await render(<ReminderSync />);
    mockProfile = { remindersEnabled: false };
    await rerender(<ReminderSync />);
    mockProfile = { remindersEnabled: true };
    await rerender(<ReminderSync />);
    expect(plannedIds()).toEqual([['due_luca_deworming'], [], ['due_luca_deworming']]);
  });

  it('cancels without waiting for the dogs when it starts switched off', async () => {
    mockProfile = { remindersEnabled: false };
    set(undefined);
    await render(<ReminderSync />);
    expect(plannedIds()).toEqual([[]]);
  });

  it('changes nothing until it knows whether reminders are on', async () => {
    mockProfile = undefined;
    set([LUCA], { luca: due('2026-12-27') });
    await render(<ReminderSync />);
    expect(mockSync).not.toHaveBeenCalled();
  });

  it('plans again when the app returns to the front, for example after allowing notifications', async () => {
    const listen = jest.spyOn(AppState, 'addEventListener');
    set([LUCA], { luca: due('2026-12-27') });
    await render(<ReminderSync />);
    jest.setSystemTime(new Date(2026, 11, 26, 13));
    await act(async () => listen.mock.calls.forEach(([, handler]) => (handler as (state: string) => void)('active')));
    expect(mockSync).toHaveBeenCalledTimes(2);
  });
});
