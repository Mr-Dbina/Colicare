import { act, fireEvent, render, screen } from '@testing-library/react-native';

import type { Pet } from '@/features/pets/petSchema';
import { pickDate } from '@/lib/testing/pickDate';

import { LabForm } from '../LabForm';
import type { Lab } from '../types';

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
jest.mock('../labs', () => ({
  ...jest.requireActual('../labs'),
  addLab: (...args: unknown[]) => mockAdd(...args),
  updateLab: (...args: unknown[]) => mockUpdate(...args),
}));
jest.mock('@/components/DialogHost', () => ({ showDialog: (dialog: object) => mockDialog(dialog) }));

const PAPU = { id: 'papu', name: 'Papu' } as Pet;
const CBC = {
  id: 'l',
  date: '2026-06-01',
  testName: 'CBC',
  value: '<0.1',
  unit: null,
  referenceRange: null,
  note: null,
} as unknown as Lab;

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const chooseUnit = async (name: string) => {
  await press('Unit');
  await press(name);
};
const unitShown = () => screen.getByRole('button', { name: 'Unit' }).props.accessibilityValue.text;

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 5, 15, 9) });
  mockProfile = ANA;
  for (const mock of [mockAdd, mockUpdate, mockDialog, mockBack, mockRetry, mockToast]) mock.mockReset();
  mockAdd.mockReturnValue(new Promise(() => {}));
  mockUpdate.mockReturnValue(new Promise(() => {}));
});
afterEach(() => jest.useRealTimers());

describe('Lab form', () => {
  // Offline, the save only settles after reconnecting, so the form must not wait for it.
  it('saves a result once and closes without waiting for the server', async () => {
    await render(<LabForm pet={PAPU} />);
    expect(screen.getByRole('header', { name: 'Add lab result' })).toBeTruthy();
    await pickDate('Date', '2026-06-10');
    await type('Test name', 'Creatinine');
    await type('Value', '<0.1');
    await chooseUnit('mg/dL');
    await type('Reference range', '0.5 to 1.8');
    await type('Note', 'Fasted');
    await press('Save');
    await press('Save');
    expect(mockAdd.mock.calls).toEqual([
      [
        'papu',
        {
          date: '2026-06-10',
          testName: 'Creatinine',
          value: '<0.1',
          unit: 'mg/dL',
          referenceRange: '0.5 to 1.8',
          note: 'Fasted',
        },
        ANA,
      ],
    ]);
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockToast.mock.calls).toEqual([['Saved']]);
  });

  it('needs a test name, and shows a text that is too long when leaving the field', async () => {
    await render(<LabForm pet={PAPU} />);
    await chooseUnit('Other / Custom');
    await type('Custom unit', 'x'.repeat(21));
    expect(screen.queryByText('Keep this to 20 characters or fewer.')).toBeNull();
    await fireEvent(screen.getByLabelText('Custom unit'), 'blur');
    expect(screen.getByText('Keep this to 20 characters or fewer.')).toBeTruthy();
    await press('Save');
    expect(screen.getByText('Enter the test name.')).toBeTruthy();
    expect(screen.getByText('Check the fields marked above.')).toBeTruthy();
    expect(mockAdd).not.toHaveBeenCalled();
    expect(mockToast).not.toHaveBeenCalled();
  });

  it('edits against the result as it was when opened', async () => {
    const { rerender } = await render(<LabForm lab={CBC} pet={PAPU} />);
    expect(screen.getByRole('header', { name: 'Edit lab result' })).toBeTruthy();
    await chooseUnit('mg/dL');
    await rerender(<LabForm lab={{ ...CBC, note: 'New note' }} pet={PAPU} />);
    await press('Save');
    expect(mockUpdate.mock.calls).toEqual([['papu', CBC, expect.objectContaining({ unit: 'mg/dL', note: null }), ANA]]);
    expect(mockAdd).not.toHaveBeenCalled();
  });

  // The other furparent can already be a day ahead.
  it('can edit a result dated tomorrow', async () => {
    await render(<LabForm lab={{ ...CBC, date: '2026-06-16' }} pet={PAPU} />);
    await press('Save');
    expect(mockUpdate).toHaveBeenCalledTimes(1);
  });

  it('says so when the server refuses it later', async () => {
    mockAdd.mockRejectedValue(new Error('denied'));
    await render(<LabForm pet={PAPU} />);
    await type('Test name', 'CBC');
    await act(async () => press('Save'));
    expect(mockDialog).toHaveBeenCalledWith({ title: "Lab result wasn't saved", body: expect.any(String) });
  });

  it('stays open and retries when the profile is missing', async () => {
    mockProfile = undefined;
    await render(<LabForm pet={PAPU} />);
    await type('Test name', 'CBC');
    await press('Save');
    expect(screen.getByText("Couldn't load your profile.")).toBeTruthy();
    expect(mockRetry).toHaveBeenCalledTimes(1);
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('lists the common units, marks the chosen one, and closes after a choice', async () => {
    await render(<LabForm pet={PAPU} />);
    expect(unitShown()).toBe('Choose a unit');
    await press('Unit');
    for (const name of ['g/dL', 'U/L', 'K/uL', '10^9/L', '%', 'ratio', 'Other / Custom'])
      expect(screen.getByRole('button', { name })).toBeTruthy();
    await press('U/L');
    expect(screen.queryByRole('header', { name: 'Unit' })).toBeNull();
    expect(unitShown()).toBe('U/L');
    expect(screen.queryByLabelText('Custom unit')).toBeNull();
    await press('Unit');
    expect(screen.getByRole('button', { name: 'U/L' })).toBeSelected();
    expect(screen.getByRole('button', { name: 'g/dL' })).not.toBeSelected();
  });

  it('keeps a saved unit that is not in the list, also after choosing Other again', async () => {
    const lab = { ...CBC, unit: 'cells/hpf' };
    await render(<LabForm lab={lab} pet={PAPU} />);
    expect(unitShown()).toBe('Other / Custom');
    expect(screen.getByLabelText('Custom unit').props.value).toBe('cells/hpf');
    await chooseUnit('Other / Custom');
    await press('Save');
    expect(mockUpdate.mock.calls[0][2].unit).toBe('cells/hpf');
  });

  // Typing "pg" on the way to "pg/cell" must not turn the field back into the listed unit.
  it('keeps the custom field open while the text matches a listed unit', async () => {
    await render(<LabForm pet={PAPU} />);
    await chooseUnit('g/dL');
    await chooseUnit('Other / Custom');
    expect(screen.getByLabelText('Custom unit').props.value).toBe('');
    await type('Custom unit', 'pg');
    expect(screen.getByLabelText('Custom unit').props.value).toBe('pg');
  });

  it('can clear the unit', async () => {
    await render(<LabForm lab={{ ...CBC, unit: '%' }} pet={PAPU} />);
    await press('Clear unit');
    expect(unitShown()).toBe('Choose a unit');
    await press('Save');
    expect(mockUpdate.mock.calls[0][2].unit).toBeNull();
  });
});
