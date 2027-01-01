import { act, fireEvent, render, screen } from '@testing-library/react-native';

import type { Pet } from '@/features/pets/petSchema';
import { pickDate } from '@/lib/testing/pickDate';

import type { Visit } from '../types';
import { VisitForm } from '../VisitForm';

const mockAdd = jest.fn();
const mockUpdate = jest.fn();
const mockDialog = jest.fn();
const mockBack = jest.fn();
const mockToast = jest.fn();
const mockRetry = jest.fn();
const ANA = { uid: 'ana', displayName: 'Ana', email: 'ana@example.com' };
let mockProfile: typeof ANA | undefined;

jest.mock('@expo/vector-icons/Ionicons', () => 'Icon');
jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 40, bottom: 24 }) }));
jest.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ profile: mockProfile, retryProfile: mockRetry }),
}));
jest.mock('../DataProvider', () => ({ useData: () => ({ offline: false }) }));
jest.mock('@/lib/firebase', () => ({}));
jest.mock('@/components/Toast', () => ({ showToast: (text: string) => mockToast(text) }));
jest.mock('../visits', () => ({
  ...jest.requireActual('../visits'),
  addVisit: (...args: unknown[]) => mockAdd(...args),
  updateVisit: (...args: unknown[]) => mockUpdate(...args),
}));
jest.mock('@/components/DialogHost', () => ({ showDialog: (dialog: object) => mockDialog(dialog) }));

const PAPU = { id: 'papu', name: 'Papu' } as Pet;
const MEDICINE = { name: 'Saline', dose: null, route: null, frequency: null, days: null, response: null };
const RASH = {
  id: 'h',
  kind: 'hospital',
  date: '2026-06-01',
  reason: 'Rash',
  notes: null,
  clinic: null,
  doctor: null,
  treatment: null,
  outcome: null,
  followUpDate: null,
  medicines: [MEDICINE],
} as unknown as Visit;

const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) => fireEvent.press(button(name));
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 5, 15, 9) });
  mockProfile = ANA;
  for (const mock of [mockAdd, mockUpdate, mockDialog, mockBack, mockRetry, mockToast]) mock.mockReset();
  mockAdd.mockReturnValue(new Promise(() => {}));
  mockUpdate.mockReturnValue(new Promise(() => {}));
});
afterEach(() => jest.useRealTimers());

describe('Add a visit', () => {
  // Offline, the save only settles after reconnecting, so the form must not wait for it.
  it('saves a hospital visit once and closes without waiting for the server', async () => {
    await render(<VisitForm kind="hospital" pet={PAPU} />);
    expect(screen.getByRole('header', { name: 'Add hospital visit' })).toBeTruthy();
    expect(screen.queryByLabelText('Symptoms')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Time' })).toBeNull();
    await type('Reason for visit', 'Skin rash');
    await type('Doctor', 'Dr. Cruz');
    await pickDate('Follow-up date', '2026-06-22');
    await press('Save');
    await press('Save');
    expect(mockAdd.mock.calls).toEqual([
      [
        'papu',
        expect.objectContaining({
          kind: 'hospital',
          date: '2026-06-15',
          reason: 'Skin rash',
          doctor: 'Dr. Cruz',
          followUpDate: '2026-06-22',
          medicines: [],
        }),
        ANA,
      ],
    ]);
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockToast.mock.calls).toEqual([['Saved']]);
  });

  it('saves an emergency with its time and two medicines', async () => {
    await render(<VisitForm kind="emergency" pet={PAPU} />);
    await press('Time');
    await fireEvent.changeText(screen.getByLabelText('Hour'), '7');
    await fireEvent.changeText(screen.getByLabelText('Minute'), '05');
    await press('AM');
    await press('OK');
    await type('What happened', 'Ate something');
    await press('Add medicine');
    await type('Medicine name', 'Charcoal');
    await fireEvent.press(screen.getByRole('radio', { name: 'Oral' }));
    await type('Days', '3');
    await type('What it did', 'Bubbles stopped');
    await press('Add medicine');
    expect(screen.getByText('Oral · 3 days')).toBeTruthy();
    await type('Medicine name', 'Saline');
    await press('Save');
    expect(mockAdd.mock.calls[0][1]).toMatchObject({
      kind: 'emergency',
      time: '07:05',
      whatHappened: 'Ate something',
      medicines: [{ ...MEDICINE, name: 'Charcoal', route: 'oral', days: 3, response: 'Bubbles stopped' }, MEDICINE],
    });
  });

  it('saves a groom with several services and no medicines', async () => {
    await render(<VisitForm kind="grooming" pet={PAPU} />);
    expect(screen.queryByRole('button', { name: 'Add medicine' })).toBeNull();
    await press('Save');
    expect(screen.getByText('Choose a service or add a note.')).toBeTruthy();
    for (const name of ['Bath', 'Nails', 'Ears', 'Bath']) {
      await fireEvent.press(screen.getByRole('checkbox', { name }));
    }
    expect(screen.queryByText('Choose a service or add a note.')).toBeNull();
    expect(screen.getByRole('checkbox', { name: 'Nails' })).toBeChecked();
    await press('Save');
    expect(mockAdd.mock.calls[0][1]).toEqual({
      kind: 'grooming',
      date: '2026-06-15',
      groomer: null,
      services: ['nails', 'ears'],
      nextGroomDate: null,
      notes: null,
    });
  });

  it('shows missing fields and a follow-up before the visit', async () => {
    await render(<VisitForm kind="emergency" pet={PAPU} />);
    expect(screen.getByText('e.g. Ate something, mouth went bubbly')).toBeTruthy();
    await pickDate('Follow-up date', '2026-06-14');
    await press('Save');
    expect(screen.getByText('Enter what happened.')).toBeTruthy();
    expect(screen.getByText("This can't be before the record's date.")).toBeTruthy();
    expect(screen.getByText('Check the fields marked above.')).toBeTruthy();
    expect(mockAdd).not.toHaveBeenCalled();
    await pickDate('Date', '2026-06-10');
    expect(screen.queryByText("This can't be before the record's date.")).toBeNull();
  });

  it('marks a medicine without a name, also after closing it', async () => {
    await render(<VisitForm kind="hospital" pet={PAPU} />);
    await type('Reason for visit', 'Rash');
    await press('Add medicine');
    await press('Save');
    expect(screen.getByText('Enter the medicine name.')).toBeTruthy();
    await press('Close medicine, Medicine 1');
    expect(screen.getByText('Enter the medicine name.')).toBeTruthy();
    expect(mockAdd).not.toHaveBeenCalled();
    await press('Remove, Medicine 1');
    await press('Save');
    expect(mockAdd.mock.calls[0][1].medicines).toEqual([]);
  });

  it('stops at 10 medicines until one is removed, and keeps the right one open', async () => {
    await render(<VisitForm kind="hospital" pet={PAPU} />);
    for (let count = 1; count <= 10; count += 1) {
      await press('Add medicine');
      await type('Medicine name', `M${count}`);
    }
    expect(button('Add medicine')).toBeDisabled();
    expect(screen.getByText('Up to 10 medicines.')).toBeTruthy();
    await press('Remove, M1');
    expect(screen.getByLabelText('Medicine name').props.value).toBe('M10');
    expect(button('Add medicine')).toBeEnabled();
    expect(screen.queryByText('Up to 10 medicines.')).toBeNull();
  });

  it('says so when the server refuses it later', async () => {
    mockAdd.mockRejectedValue(new Error('denied'));
    await render(<VisitForm kind="hospital" pet={PAPU} />);
    await type('Reason for visit', 'Rash');
    await act(async () => press('Save'));
    expect(mockDialog).toHaveBeenCalledWith({ title: "Hospital visit wasn't saved", body: expect.any(String) });
  });

  it('stays open and retries when the profile is missing', async () => {
    mockProfile = undefined;
    await render(<VisitForm kind="hospital" pet={PAPU} />);
    await type('Reason for visit', 'Rash');
    await press('Save');
    expect(screen.getByText("Couldn't load your profile.")).toBeTruthy();
    expect(mockRetry).toHaveBeenCalledTimes(1);
    expect(mockBack).not.toHaveBeenCalled();
  });
});

describe('Edit a visit', () => {
  it('locks the date and saves against the visit as it was when opened', async () => {
    const { rerender } = await render(<VisitForm kind="hospital" pet={PAPU} visit={RASH} />);
    expect(screen.getByText('Jun 1, 2026')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Date' })).toBeNull();
    expect(screen.getByText(/date can't be changed/)).toBeTruthy();
    await type('Doctor', 'Dr. Cruz');
    await rerender(<VisitForm kind="hospital" pet={PAPU} visit={{ ...RASH, notes: 'New note' }} />);
    await press('Save');
    expect(mockUpdate.mock.calls).toEqual([
      ['papu', RASH, expect.objectContaining({ date: '2026-06-01', doctor: 'Dr. Cruz', notes: null }), ANA],
    ]);
    expect(mockAdd).not.toHaveBeenCalled();
  });

  // The other furparent can already be a day ahead.
  it('can edit a visit dated tomorrow, because its date is locked', async () => {
    await render(<VisitForm kind="hospital" pet={PAPU} visit={{ ...RASH, date: '2026-06-16' }} />);
    await press('Save');
    expect(mockUpdate).toHaveBeenCalledTimes(1);
  });
});
