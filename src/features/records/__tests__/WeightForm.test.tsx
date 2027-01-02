import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Keyboard } from 'react-native';

import type { Pet } from '@/features/pets/petSchema';
import { pickDate } from '@/lib/testing/pickDate';

import type { Weight } from '../types';
import { WeightForm } from '../WeightForm';

const mockSave = jest.fn();
const mockDialog = jest.fn();
const mockBack = jest.fn();
const mockToast = jest.fn();
const ANA = { uid: 'ana', displayName: 'Ana', email: 'ana@example.com', preferredUnit: 'kg' };
let mockProfile: typeof ANA | undefined;

jest.mock('@expo/vector-icons/Ionicons', () => 'Icon');
jest.mock('expo-router', () => ({ useRouter: () => ({ back: mockBack }) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 40, bottom: 24 }) }));
jest.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ profile: mockProfile, retryProfile: jest.fn() }),
}));
jest.mock('../DataProvider', () => ({ useData: () => ({ offline: false }) }));
jest.mock('@/lib/firebase', () => ({}));
jest.mock('@/components/Toast', () => ({ showToast: (text: string) => mockToast(text) }));
jest.mock('../weights', () => ({
  ...jest.requireActual('../weights'),
  saveWeight: (...args: unknown[]) => mockSave(...args),
}));
jest.mock('@/components/DialogHost', () => ({ showDialog: (dialog: object) => mockDialog(dialog) }));

const PAPU = { id: 'papu', name: 'Papu' } as Pet;
const JUNE_1 = { id: '2026-06-01', date: '2026-06-01', weightKg: 12.41, note: 'Before food' } as Weight;

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const type = (label: string, text: string) => fireEvent.changeText(screen.getByLabelText(label), text);
const pick = (date: string) => pickDate('Date', date);

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 5, 15, 9) });
  mockProfile = ANA;
  for (const mock of [mockSave, mockDialog, mockBack, mockToast]) mock.mockReset();
  mockSave.mockReturnValue(new Promise(() => {}));
});
afterEach(() => jest.useRealTimers());

describe('Add a weight', () => {
  it('saves a new date once, without asking or waiting for the server', async () => {
    await render(<WeightForm pet={PAPU} weights={[JUNE_1]} />);
    expect(screen.getByRole('header', { name: 'Add weight' })).toBeTruthy();
    await type('Weight (kg)', '12.8');
    await press('Save');
    await press('Save');
    expect(mockDialog).not.toHaveBeenCalled();
    expect(mockSave.mock.calls).toEqual([['papu', { date: '2026-06-15', weightKg: 12.8, note: null }, undefined, ANA]]);
    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockToast.mock.calls).toEqual([['Saved']]);
  });

  it('asks before replacing the weight of a date that has one, and Cancel keeps the form open', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    await render(<WeightForm pet={PAPU} weights={[JUNE_1]} />);
    await type('Weight (kg)', '13');
    await pick('2026-06-01');
    await press('Save');
    expect(screen.getByRole('header', { name: 'Replace the weight?' })).toBeTruthy();
    expect(screen.getByText('Jun 1, 2026 already has 12.41 kg. Its weight and note will be replaced.')).toBeTruthy();
    expect(dismiss).toHaveBeenCalled();
    expect(mockDialog).not.toHaveBeenCalled();
    await press('Cancel');
    expect(screen.queryByText('Replace the weight?')).toBeNull();
    expect(screen.getByLabelText('Weight (kg)').props.value).toBe('13');
    expect(mockSave).not.toHaveBeenCalled();
    expect(mockBack).not.toHaveBeenCalled();
    await press('Save');
    await press('Replace');
    expect(mockSave.mock.calls).toEqual([['papu', { date: '2026-06-01', weightKg: 13, note: null }, JUNE_1, ANA]]);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  it('treats the Android back button as Cancel', async () => {
    await render(<WeightForm pet={PAPU} weights={[{ ...JUNE_1, id: '2026-06-15', date: '2026-06-15' }]} />);
    await type('Weight (kg)', '13');
    await press('Save');
    await fireEvent(screen.getByText('Replace the weight?'), 'requestClose');
    expect(screen.queryByText('Replace the weight?')).toBeNull();
    expect(screen.getByLabelText('Weight (kg)').props.value).toBe('13');
    expect(mockSave).not.toHaveBeenCalled();
    expect(mockBack).not.toHaveBeenCalled();
  });

  it.each(['', '0', '-3', '500', 'abc'])('refuses the weight %p', async (text) => {
    await render(<WeightForm pet={PAPU} weights={[]} />);
    await type('Weight (kg)', text);
    await press('Save');
    expect(screen.getByText('Enter a weight above 0 and under 500 kg.')).toBeTruthy();
    expect(mockSave).not.toHaveBeenCalled();
  });

  it('gives the limit in the chosen unit', async () => {
    mockProfile = { ...ANA, preferredUnit: 'lb' };
    await render(<WeightForm pet={PAPU} weights={[]} />);
    await type('Weight (lb)', '1102.3');
    await press('Save');
    expect(screen.getByText('Enter a weight above 0 and under 1102.3 lb.')).toBeTruthy();
    expect(mockSave).not.toHaveBeenCalled();
  });

  it('reads pounds when that is the chosen unit', async () => {
    mockProfile = { ...ANA, preferredUnit: 'lb' };
    await render(<WeightForm pet={PAPU} weights={[]} />);
    await type('Weight (lb)', '27.3');
    await press('Save');
    expect(mockSave.mock.calls[0][1].weightKg).toBe(12.38);
  });

  // A profile that arrives late must not turn typed kilograms into pounds.
  it('keeps the unit it opened with', async () => {
    mockProfile = undefined;
    const { rerender } = await render(<WeightForm pet={PAPU} weights={[]} />);
    await type('Weight (kg)', '12');
    mockProfile = { ...ANA, preferredUnit: 'lb' };
    await rerender(<WeightForm pet={PAPU} weights={[]} />);
    await press('Save');
    expect(mockSave.mock.calls[0][1].weightKg).toBe(12);
  });

  it('says so when the server refuses it later', async () => {
    mockSave.mockRejectedValue(new Error('denied'));
    await render(<WeightForm pet={PAPU} weights={[]} />);
    await type('Weight (kg)', '12');
    await act(async () => press('Save'));
    expect(mockDialog).toHaveBeenCalledWith({ title: "Weight wasn't saved", body: expect.any(String) });
  });
});

describe('Grams', () => {
  const choose = (name: string) => fireEvent.press(screen.getByRole('radio', { name }));

  it('keeps the typed number of a new weight when the unit changes', async () => {
    await render(<WeightForm pet={PAPU} weights={[]} />);
    await type('Weight (kg)', '4.5');
    await choose('g');
    expect(screen.getByLabelText('Weight (g)').props.value).toBe('4.5');
    await press('Save');
    expect(mockSave.mock.calls[0][1].weightKg).toBe(0.0045);
  });

  it('starts in grams when the last weight was small', async () => {
    await render(<WeightForm pet={PAPU} weights={[{ ...JUNE_1, weightKg: 0.02 }]} />);
    expect(screen.getByLabelText('Weight (g)').props.value).toBe('');
  });

  it('converts a saved weight that was not touched, and stores it unchanged', async () => {
    await render(<WeightForm pet={PAPU} weight={JUNE_1} weights={[JUNE_1]} />);
    await choose('g');
    expect(screen.getByLabelText('Weight (g)').props.value).toBe('12410');
    await press('Save');
    expect(mockSave.mock.calls[0][1].weightKg).toBe(12.41);
  });
});

describe('Edit a weight', () => {
  it('locks the date, never asks to replace itself, and saves against the entry as it was when opened', async () => {
    const { rerender } = await render(<WeightForm pet={PAPU} weight={JUNE_1} weights={[JUNE_1]} />);
    expect(screen.getByRole('header', { name: 'Edit weight' })).toBeTruthy();
    expect(screen.getByText('Jun 1, 2026')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Date' })).toBeNull();
    await type('Weight (kg)', '12.6');
    const newer = { ...JUNE_1, note: 'New note' };
    await rerender(<WeightForm pet={PAPU} weight={newer} weights={[newer]} />);
    await press('Save');
    expect(mockDialog).not.toHaveBeenCalled();
    expect(mockSave.mock.calls).toEqual([
      ['papu', { date: '2026-06-01', weightKg: 12.6, note: 'Before food' }, JUNE_1, ANA],
    ]);
  });

  // 12.41 kg shows as 27.4 lb, which would read back as 12.43 kg.
  it('does not change the stored weight when only the note is edited in pounds', async () => {
    mockProfile = { ...ANA, preferredUnit: 'lb' };
    await render(<WeightForm pet={PAPU} weight={JUNE_1} weights={[JUNE_1]} />);
    expect(screen.getByLabelText('Weight (lb)').props.value).toBe('27.4');
    await type('Note', 'After food');
    await press('Save');
    expect(mockSave.mock.calls[0][1]).toEqual({ date: '2026-06-01', weightKg: 12.41, note: 'After food' });
  });

  // The other furparent can already be a day ahead.
  it('can edit a weight dated tomorrow, because its date is locked', async () => {
    await render(<WeightForm pet={PAPU} weight={{ ...JUNE_1, date: '2026-06-16' }} weights={[]} />);
    await press('Save');
    expect(mockSave).toHaveBeenCalledTimes(1);
  });
});
