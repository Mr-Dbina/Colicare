import { fireEvent, render, screen, within } from '@testing-library/react-native';

import Records from '../(app)/(tabs)/records';

const mockNavigate = jest.fn();
const mockSetParams = jest.fn();
const mockPush = jest.fn();
let mockParams: { filter?: string };
let mockUnit: string;
let mockData: object;

jest.mock('@expo/vector-icons/Ionicons', () => 'Icon');
jest.mock('expo-router', () => ({
  useRouter: () => ({ navigate: mockNavigate, setParams: mockSetParams, push: mockPush }),
  useLocalSearchParams: () => mockParams,
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 40, bottom: 24 }) }));
jest.mock('@/features/auth/AuthProvider', () => ({ useAuth: () => ({ profile: { preferredUnit: mockUnit } }) }));
jest.mock('@/features/records/DataProvider', () => ({ useData: () => mockData }));
jest.mock('@/lib/firebase', () => ({}));

const at = { toMillis: () => 1 };
const base = { createdAt: at, updatedAt: at };
const PAPU = { id: 'papu', name: 'Papu' };
const PUMA = { id: 'puma', name: 'Puma' };
const EMPTY = { members: [], preventive: [], visits: [], labs: [], weights: [] };
const FULL = {
  papu: {
    ...EMPTY,
    preventive: [
      { ...base, id: 'p1', type: 'vaccine', name: 'Rabies', doneDate: '2026-12-20' },
      { ...base, id: 'p2', type: 'deworming', name: null, doneDate: '2025-12-20' },
    ],
    visits: [{ ...base, id: 'h', kind: 'hospital', date: '2026-11-02', reason: 'Skin rash' }],
    weights: [{ ...base, id: 'w', date: '2026-11-01', weightKg: 10 }],
  },
  puma: {
    ...EMPTY,
    visits: [
      { ...base, id: 'e', kind: 'emergency', date: '2026-12-24', whatHappened: 'Ate chocolate' },
      {
        ...base,
        id: 'g',
        kind: 'grooming',
        date: '2026-11-30',
        groomer: null,
        services: ['bath', 'nails'],
        notes: null,
      },
    ],
    labs: [{ ...base, id: 'l', date: '2026-12-01', testName: 'CBC' }],
  },
};
// The filter, the row it shows, the dog, the section it opens, and the message without records.
const FILTERS = [
  ['Preventive', 'preventive', 'Rabies', 'papu', 'No preventive care yet.'],
  ['Hospital', 'hospital', 'Skin rash', 'papu', 'No hospital visits yet.'],
  ['Emergency', 'emergency', 'Ate chocolate', 'puma', 'No emergencies yet.'],
  ['Grooming', 'grooming', 'Bath, Nails', 'puma', 'No grooming yet.'],
  ['Labs', 'lab', 'CBC', 'puma', 'No lab results yet.'],
  ['Weight', 'weight', '10 kg', 'papu', 'No weights yet.'],
];
const show = (pets: unknown, records: object = {}, rest: object = {}) => {
  mockData = { pets, records, failed: false, offline: false, ...rest };
  return render(<Records />);
};

beforeEach(() => {
  for (const mock of [mockNavigate, mockSetParams, mockPush]) mock.mockReset();
  mockParams = {};
  mockUnit = 'kg';
});

describe('Records', () => {
  it('shows the records of all dogs under their month, newest first', async () => {
    await show([PAPU, PUMA], FULL);
    const months = screen.getAllByTestId('month');
    const rows = months.map((month) => within(month).getAllByRole('button'));
    expect(months.map((month) => within(month).getByRole('header').props.children)).toEqual([
      'December 2026',
      'November 2026',
      'December 2025',
    ]);
    expect(rows.map(({ length }) => length)).toEqual([3, 3, 1]);
    [
      ['Ate chocolate', 'Emergency', 'Puma · Dec 24, 2026'],
      ['Rabies', 'Preventive', 'Papu · Dec 20, 2026'],
      ['CBC', 'Labs', 'Puma · Dec 1, 2026'],
      ['Bath, Nails', 'Grooming', 'Puma · Nov 30, 2026'],
      ['Skin rash', 'Hospital', 'Papu · Nov 2, 2026'],
      ['10 kg', 'Weight', 'Papu · Nov 1, 2026'],
      ['Deworming', 'Preventive', 'Papu · Dec 20, 2025'],
    ].forEach((texts, index) => {
      for (const text of texts) expect(within(rows.flat()[index]).getByText(text)).toBeTruthy();
    });
  });

  it('starts with All, and has the 7 filters in order', async () => {
    await show([PAPU], { papu: EMPTY });
    const pills = screen.getAllByRole('radio');
    expect(pills).toHaveLength(7);
    ['All', ...FILTERS.map(([label]) => label)].forEach((label, index) =>
      expect(pills[index]).toHaveTextContent(label),
    );
    expect(pills[0]).toBeChecked();
    expect(screen.getByText('No records yet.')).toBeTruthy();
  });

  it.each(FILTERS)('%s shows only its own records', async (label, filter, text) => {
    const { rerender } = await show([PAPU, PUMA], FULL);
    await fireEvent.press(screen.getByRole('radio', { name: label }));
    expect(mockSetParams.mock.calls).toEqual([[{ filter }]]);
    mockParams = { filter };
    await rerender(<Records />);
    expect(screen.getByRole('radio', { name: label })).toBeChecked();
    expect(screen.getByText(text)).toBeTruthy();
    expect(screen.getAllByRole('button')).toHaveLength(filter === 'preventive' ? 2 : 1);
  });

  it.each(FILTERS)('%s has its own empty message', async (_label, filter, _text, _dog, message) => {
    mockParams = { filter };
    await show([PAPU, PUMA], { papu: EMPTY, puma: EMPTY });
    expect(screen.getByText(message)).toBeTruthy();
    expect(screen.queryByText('No records yet.')).toBeNull();
  });

  it.each(FILTERS)('opens the dog at the section of a tapped %s row', async (_label, section, text, petId) => {
    await show([PAPU, PUMA], FULL);
    await fireEvent.press(screen.getByText(text));
    expect(mockNavigate.mock.calls).toEqual([[{ pathname: '/pets/[petId]/records', params: { petId, section } }]]);
  });

  it('names who edited a record, and only on that row', async () => {
    const edited = { ...FULL.papu.weights[0], updatedAt: { toMillis: () => 2 }, updatedByName: 'Ben' };
    await show([PAPU, PUMA], { ...FULL, papu: { ...FULL.papu, weights: [edited] } });
    expect(screen.getAllByText(/^Edited by/)).toHaveLength(1);
    const row = screen.getAllByRole('button').find((button) => within(button).queryByText('10 kg'))!;
    expect(within(row).getByText(/^Edited by Ben/)).toBeTruthy();
  });

  it('shows weights in the chosen unit', async () => {
    mockUnit = 'lb';
    await show([PAPU, PUMA], FULL);
    expect(screen.getByText('22.0 lb')).toBeTruthy();
  });

  it('never says a filter is empty before every dog has loaded', async () => {
    await show([PAPU, PUMA], { papu: EMPTY });
    expect(screen.getByLabelText('Loading')).toBeTruthy();
    expect(screen.queryByText('No records yet.')).toBeNull();
  });

  it('shows an error instead of loading forever', async () => {
    await show(undefined, {}, { failed: true });
    expect(screen.getByText('Something went wrong. Please try again.')).toBeTruthy();
  });

  it('offers to add a dog when there are none', async () => {
    await show([]);
    expect(screen.getByText('No pets yet')).toBeTruthy();
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
  });
});
