import { act, fireEvent, render, screen } from '@testing-library/react-native';

import type { Pet } from '@/features/pets/petSchema';
import { pickDate } from '@/lib/testing/pickDate';

import { PreventiveForm } from '../PreventiveForm';
import type { Preventive } from '../types';

const mockAdd = jest.fn();
const mockUpdate = jest.fn();
const mockDialog = jest.fn();
const mockBack = jest.fn();
const mockToast = jest.fn();
const mockRetry = jest.fn();
const ANA = { uid: 'ana', displayName: 'Ana', email: 'ana@example.com' };
let mockProfile: typeof ANA | undefined;
let mockRecords: object;

jest.mock('@expo/vector-icons/Ionicons', () => 'Icon');
jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 40, bottom: 24 }) }));
jest.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ profile: mockProfile, retryProfile: mockRetry }),
}));
jest.mock('../DataProvider', () => ({ useData: () => ({ offline: false, records: mockRecords }) }));
jest.mock('@/lib/firebase', () => ({}));
jest.mock('@/components/Toast', () => ({ showToast: (text: string) => mockToast(text) }));
jest.mock('../preventive', () => ({
  ...jest.requireActual('../preventive'),
  addPreventive: (...args: unknown[]) => mockAdd(...args),
  updatePreventive: (...args: unknown[]) => mockUpdate(...args),
}));
jest.mock('@/components/DialogHost', () => ({ showDialog: (dialog: object) => mockDialog(dialog) }));

const PAPU = { id: 'papu', name: 'Papu' } as Pet;
const RABIES = {
  id: 'r',
  type: 'vaccine',
  name: 'Rabies',
  doneDate: '2025-06-01',
  intervalMonths: 12,
  nextDueDate: '2026-06-01',
  note: 'Left leg',
  createdAt: null,
} as Preventive;

const button = (name: string) => screen.getByRole('button', { name });
const save = () => fireEvent.press(button('Save'));
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 5, 15, 9) });
  mockProfile = ANA;
  mockRecords = {};
  for (const mock of [mockAdd, mockUpdate, mockDialog, mockBack, mockRetry, mockToast]) mock.mockReset();
  mockAdd.mockReturnValue(new Promise(() => {}));
  mockUpdate.mockReturnValue(new Promise(() => {}));
});
afterEach(() => jest.useRealTimers());

describe('Add preventive care', () => {
  // Offline, the save only settles after reconnecting, so the form must not wait for it.
  it('saves once and closes without waiting for the server', async () => {
    await render(<PreventiveForm pet={PAPU} type="vaccine" />);
    await type('Vaccine name', 'Rabies');
    await save();
    await save();
    expect(mockAdd.mock.calls).toEqual([
      [
        'papu',
        {
          type: 'vaccine',
          name: 'Rabies',
          doneDate: '2026-06-15',
          intervalMonths: 12,
          nextDueDate: '2027-06-15',
          note: null,
        },
        ANA,
      ],
    ]);
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockToast.mock.calls).toEqual([['Saved']]);
  });

  it('uses the interval of the chosen type, and asks a name only for a vaccine', async () => {
    await render(<PreventiveForm pet={PAPU} type="vaccine" />);
    await type('Vaccine name', 'x'.repeat(61));
    await fireEvent.press(screen.getByRole('radio', { name: 'Deworming' }));
    expect(screen.queryByLabelText('Vaccine name')).toBeNull();
    expect(screen.getByLabelText('Interval (months)').props.value).toBe('3');
    await save();
    expect(mockAdd.mock.calls[0][1]).toMatchObject({ type: 'deworming', name: null, nextDueDate: '2026-09-15' });
  });

  it('keeps next due in step with the done date and interval', async () => {
    await render(<PreventiveForm pet={PAPU} type="tick_flea" />);
    expect(button('Next due date')).toHaveTextContent('Jul 15, 2026');
    await pickDate('Done date', '2026-05-31');
    expect(button('Next due date')).toHaveTextContent('Jun 30, 2026');
    await type('Interval (months)', '2');
    expect(button('Next due date')).toHaveTextContent('Jul 31, 2026');
  });

  it('never overwrites a next due date that was picked by hand', async () => {
    await render(<PreventiveForm pet={PAPU} type="vaccine" />);
    await pickDate('Next due date', '2026-12-24');
    await type('Interval (months)', '6');
    await pickDate('Done date', '2026-06-01');
    await fireEvent.press(screen.getByRole('radio', { name: 'Deworming' }));
    await save();
    expect(mockAdd.mock.calls[0][1]).toMatchObject({ doneDate: '2026-06-01', nextDueDate: '2026-12-24' });
  });

  it('suggests saved vaccine names until one is filled in', async () => {
    const own = { visits: [], labs: [], weights: [], members: [] };
    mockRecords = {
      papu: { ...own, preventive: [RABIES] },
      puma: { ...own, preventive: [{ ...RABIES, name: 'DHPPi' }] },
    };
    await render(<PreventiveForm pet={PAPU} type="vaccine" />);
    expect(button('DHPPi')).toBeTruthy();
    await type('Vaccine name', 'rab');
    expect(screen.queryByRole('button', { name: 'DHPPi' })).toBeNull();
    await fireEvent.press(button('Rabies'));
    expect(screen.getByLabelText('Vaccine name').props.value).toBe('Rabies');
    expect(screen.queryByRole('button', { name: 'Rabies' })).toBeNull();
  });

  it.each(['', '0', '61', '1.5', 'abc'])('refuses the interval "%s"', async (months) => {
    await render(<PreventiveForm pet={PAPU} type="deworming" />);
    await type('Interval (months)', months);
    await save();
    expect(screen.getByText('Enter 1 to 60 months.')).toBeTruthy();
    expect(mockAdd).not.toHaveBeenCalled();
  });

  it('shows the missing name and a next due date before the done date', async () => {
    await render(<PreventiveForm pet={PAPU} type="vaccine" />);
    await pickDate('Next due date', '2026-06-14');
    await save();
    expect(screen.getByText('Enter the vaccine name.')).toBeTruthy();
    expect(screen.getByText("This can't be before the record's date.")).toBeTruthy();
    expect(mockAdd).not.toHaveBeenCalled();
    await pickDate('Done date', '2026-06-10');
    expect(screen.queryByText("This can't be before the record's date.")).toBeNull();
  });

  it('says so when the server refuses it later', async () => {
    mockAdd.mockRejectedValue(new Error('denied'));
    await render(<PreventiveForm pet={PAPU} type="tick_flea" />);
    await act(async () => save());
    expect(mockDialog).toHaveBeenCalledWith({ title: "Tick & flea wasn't saved", body: expect.any(String) });
  });

  it('stays open and retries when the profile is missing', async () => {
    mockProfile = undefined;
    await render(<PreventiveForm pet={PAPU} type="tick_flea" />);
    await save();
    expect(screen.getByText("Couldn't load your profile.")).toBeTruthy();
    expect(mockRetry).toHaveBeenCalledTimes(1);
    expect(mockBack).not.toHaveBeenCalled();
  });
});

describe('Edit preventive care', () => {
  it('locks the type and saves against the record as it was when opened', async () => {
    const { rerender } = await render(<PreventiveForm pet={PAPU} type="vaccine" record={RABIES} />);
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.getByText('Vaccine')).toBeTruthy();
    expect(screen.getByLabelText('Note').props.value).toBe('Left leg');
    await pickDate('Done date', '2025-06-03');
    await rerender(<PreventiveForm pet={PAPU} type="vaccine" record={{ ...RABIES, note: 'Right leg' }} />);
    await save();
    expect(mockUpdate.mock.calls).toEqual([
      [
        'papu',
        RABIES,
        expect.objectContaining({ doneDate: '2025-06-03', nextDueDate: '2026-06-03', note: 'Left leg' }),
        ANA,
      ],
    ]);
    expect(mockAdd).not.toHaveBeenCalled();
  });

  it('keeps a next due date that was picked by hand before', async () => {
    const custom = { ...RABIES, nextDueDate: '2026-08-08' };
    await render(<PreventiveForm pet={PAPU} type="vaccine" record={custom} />);
    await type('Interval (months)', '6');
    expect(button('Next due date')).toHaveTextContent('Aug 8, 2026');
  });
});

describe('Mark done', () => {
  it('adds a record for today with the same care, and never edits the old one', async () => {
    await render(<PreventiveForm markDone pet={PAPU} type="vaccine" record={{ ...RABIES, intervalMonths: 6 }} />);
    expect(screen.getByRole('header', { name: 'Mark done' })).toBeTruthy();
    expect(screen.getByText('Vaccine: Rabies')).toBeTruthy();
    expect(screen.queryByLabelText('Vaccine name')).toBeNull();
    await save();
    expect(mockAdd.mock.calls[0][1]).toEqual({
      type: 'vaccine',
      name: 'Rabies',
      doneDate: '2026-06-15',
      intervalMonths: 6,
      nextDueDate: '2026-12-15',
      note: null,
    });
    expect(mockUpdate).not.toHaveBeenCalled();
  });
});
