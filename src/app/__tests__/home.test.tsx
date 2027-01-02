import { fireEvent, render, screen } from '@testing-library/react-native';

import { GestureHandlerRootView } from 'react-native-gesture-handler';

import type { useData } from '@/features/records/DataProvider';

import { setTextScale } from '@/lib/testing/textScale';

import Home from '../(app)/(tabs)/home';

const mockPush = jest.fn();
const mockNavigate = jest.fn();
const mockSetParams = jest.fn();
let mockParams: { joined?: string };
let mockLeave: () => void;
let mockData: Partial<ReturnType<typeof useData>>;

jest.mock('@expo/vector-icons/Ionicons', () => 'Icon');
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, navigate: mockNavigate }),
  useLocalSearchParams: () => mockParams,
  useNavigation: () => ({ setParams: mockSetParams }),
  // Runs the cleanup when the screen is left, as the real one does.
  useFocusEffect: (effect: () => () => void) => {
    mockLeave = effect();
  },
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 40, bottom: 24 }) }));
jest.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ profile: { displayName: 'Ana Cruz', preferredUnit: 'kg' } }),
}));
jest.mock('@/features/records/DataProvider', () => ({ useData: () => mockData }));
jest.mock('@/lib/firebase', () => ({}));

const at = { toMillis: () => 1 };
const PAPU = { id: 'papu', name: 'Papu', coat: 'berry', sex: 'male', birthDate: null, breed: null, photoDataUrl: null };
const EMPTY = { members: [], preventive: [], visits: [], labs: [], weights: [] };
const shot = (id: string, name: string, nextDueDate: string) => ({
  id,
  type: 'vaccine',
  name,
  doneDate: '2025-01-01',
  nextDueDate,
  createdAt: at,
});
const dogPage = (petId: string, section: string) => ({
  pathname: '/pets/[petId]/records',
  params: { petId, section },
});
const show = (pets: unknown, records: unknown = {}, rest: object = {}) => {
  mockData = { pets, records, failed: false, offline: false, ...rest } as never;
  return render(<Home />, { wrapper: GestureHandlerRootView });
};

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 5, 15, 9) });
  mockPush.mockReset();
  mockNavigate.mockReset();
  mockSetParams.mockReset();
  mockParams = {};
});
afterEach(() => {
  jest.useRealTimers();
  setTextScale(1);
});

describe('Home', () => {
  it.each([
    [9, 'Good morning, Ana'],
    [12, 'Good afternoon, Ana'],
    [18, 'Good evening, Ana'],
  ])('greets by first name at %i:00', async (hour, text) => {
    jest.setSystemTime(new Date(2026, 5, 15, hour));
    await show([]);
    expect(screen.getByRole('header', { name: text })).toBeTruthy();
  });

  it('shows a loading state, never "No pets yet", before the first answer', async () => {
    await show(undefined);
    expect(screen.getByLabelText('Loading')).toBeTruthy();
    expect(screen.queryByText('No pets yet')).toBeNull();
  });

  it('shows an error instead of loading forever', async () => {
    await show(undefined, {}, { failed: true });
    expect(screen.getByText('Something went wrong. Please try again.')).toBeTruthy();
    expect(screen.queryByLabelText('Loading')).toBeNull();
  });

  it('offers Add pet and Join with code when there are no dogs', async () => {
    await show([]);
    expect(screen.getByText('No pets yet')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Add pet' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Join with code' }));
    expect(mockPush.mock.calls).toEqual([['/pets/new'], ['/join']]);
  });

  it('never says nothing is due while records are still loading', async () => {
    await show([PAPU]);
    expect(screen.getByText('Papu')).toBeTruthy();
    expect(screen.queryByText('Nothing due. Enjoy the cuddles.')).toBeNull();
  });

  it('opens the page of the front dog', async () => {
    await show([PAPU], { papu: EMPTY });
    await fireEvent.press(screen.getByTestId('deck-front'));
    expect(mockNavigate).toHaveBeenCalledWith({ pathname: '/pets/[petId]/records', params: { petId: 'papu' } });
  });

  it('shows empty sections for a new dog', async () => {
    await show([PAPU], { papu: EMPTY });
    expect(screen.getByText('Nothing due. Enjoy the cuddles.')).toBeTruthy();
    expect(screen.getAllByText('None yet')).toHaveLength(4);
    expect(screen.getAllByText('No weight yet').length).toBeGreaterThan(0);
  });

  const PUMA = { ...PAPU, id: 'puma', name: 'Puma' };
  const groomed = (nextGroomDate: string) => [
    { id: 'g', kind: 'grooming', date: '2026-01-01', nextGroomDate, createdAt: at, updatedAt: at },
  ];

  it('lists every due item as a card, overdue first, with grooming last', async () => {
    const preventive = [
      shot('e', 'E', '2027-01-01'),
      shot('b', 'B', '2026-06-15'),
      shot('a', 'A', '2026-06-01'),
      shot('c', 'C', '2026-07-01'),
      { ...shot('d', 'D', '2026-12-27'), type: 'deworming', name: null },
    ];
    await show([PAPU], { papu: { ...EMPTY, preventive, visits: groomed('2026-05-01') } });
    const cards = screen.getAllByTestId('care-card');
    expect(cards).toHaveLength(6);
    expect(cards[0]).toHaveTextContent('Papu - AOverdue · Jun 1, 2026');
    expect(cards[1]).toHaveTextContent('Papu - BToday · Jun 15, 2026');
    expect(cards[2]).toHaveTextContent('Papu - CJul 1, 2026');
    expect(cards[3]).toHaveTextContent('Papu - DewormDec 27, 2026');
    expect(cards[4]).toHaveTextContent('Papu - EJan 1, 2027');
    expect(cards[5]).toHaveTextContent('Papu - GroomingOverdue · May 1, 2026');
  });

  it('opens Records without a filter from See all', async () => {
    await show([PAPU], { papu: EMPTY });
    await fireEvent.press(screen.getByRole('button', { name: 'See all' }));
    expect(mockNavigate.mock.calls).toEqual([['/records']]);
  });

  it('opens the dog page from the card, and Mark done from the checkbox, also before the due date', async () => {
    await show([PAPU], { papu: { ...EMPTY, preventive: [shot('a', 'Rabies', '2026-12-28')] } });
    await fireEvent.press(screen.getByText('Papu - Rabies'));
    expect(mockNavigate.mock.calls).toEqual([[dogPage('papu', 'preventive')]]);
    const box = screen.getByRole('checkbox', { name: 'Mark done, Papu - Rabies' });
    expect(box).not.toBeChecked();
    await fireEvent.press(box);
    expect(mockNavigate).toHaveBeenLastCalledWith({
      pathname: '/pets/[petId]/preventive',
      params: { petId: 'papu', recordId: 'a', mode: 'done' },
    });
  });

  it('merges dogs with the same care and date, and asks which dog', async () => {
    const both = {
      papu: { ...EMPTY, preventive: [shot('a', 'Rabies', '2026-12-28')] },
      puma: { ...EMPTY, preventive: [shot('b', 'Rabies', '2026-12-28')] },
    };
    const { rerender } = await show([PAPU, PUMA], both);
    expect(screen.getAllByTestId('care-card')).toHaveLength(1);

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Mark done, Papu & Puma - Rabies' }));
    expect(screen.getByRole('header', { name: 'Which pet?' })).toBeTruthy();
    expect(mockNavigate).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Puma' }));
    expect(mockNavigate.mock.calls).toEqual([
      [{ pathname: '/pets/[petId]/preventive', params: { petId: 'puma', recordId: 'b', mode: 'done' } }],
    ]);
    expect(screen.queryByText('Which pet?')).toBeNull();

    await fireEvent.press(screen.getByText('Papu & Puma - Rabies'));
    await fireEvent.press(screen.getByRole('button', { name: 'Puma' }));
    expect(mockNavigate).toHaveBeenLastCalledWith(dogPage('puma', 'preventive'));

    // Puma's new record has a later due date, so Papu stays alone on the old card.
    const done = { ...shot('b2', 'Rabies', '2027-06-15'), doneDate: '2026-06-15' };
    mockData = {
      ...mockData,
      records: { ...both, puma: { ...EMPTY, preventive: [...both.puma.preventive, done] } },
    } as never;
    await rerender(<Home />);
    expect(screen.getByText('Papu - Rabies')).toBeTruthy();
    expect(screen.getByText('Puma - Rabies')).toBeTruthy();
    expect(screen.queryByText('Papu & Puma - Rabies')).toBeNull();
  });

  it('joins three dogs with commas and "&"', async () => {
    const own = { ...EMPTY, preventive: [shot('a', 'Rabies', '2026-12-28')] };
    await show([PAPU, PUMA, { ...PAPU, id: 'luca', name: 'Luca' }], { papu: own, puma: own, luca: own });
    expect(screen.getByText('Papu, Puma & Luca - Rabies')).toBeTruthy();
  });

  it('opens the grooming section from a grooming card', async () => {
    await show([PAPU], { papu: { ...EMPTY, visits: groomed('2026-07-01') } });
    await fireEvent.press(screen.getByText('Papu - Grooming'));
    expect(mockNavigate.mock.calls).toEqual([[dogPage('papu', 'grooming')]]);
  });

  it('opens a new groom from the checkbox of a grooming card', async () => {
    await show([PAPU], { papu: { ...EMPTY, visits: groomed('2026-07-01') } });
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Mark done, Papu - Grooming' }));
    expect(mockNavigate.mock.calls).toEqual([
      [{ pathname: '/pets/[petId]/visit', params: { petId: 'papu', kind: 'grooming' } }],
    ]);
  });

  it('shows the latest record in each tile', async () => {
    const visits = [
      { id: 'h1', kind: 'hospital', date: '2026-01-01', reason: 'Old checkup', createdAt: at },
      { id: 'h2', kind: 'hospital', date: '2026-02-01', reason: 'Skin rash', createdAt: at },
      { id: 'e1', kind: 'emergency', date: '2026-03-01', whatHappened: 'Ate chocolate', createdAt: at },
    ];
    await show([PAPU], { papu: { ...EMPTY, visits } });
    expect(screen.getByText('Skin rash')).toBeTruthy();
    expect(screen.queryByText('Old checkup')).toBeNull();
    expect(screen.getByText('Ate chocolate')).toBeTruthy();
  });

  const TILES = [
    ['Hospital visits', 'hospital'],
    ['Emergency', 'emergency'],
    ['Lab results', 'lab'],
    ['Grooming', 'grooming'],
  ];

  it.each(TILES)('opens the dog shown on the %s tile at that section', async (title, kind) => {
    const visit = { id: 'v', kind, date: '2026-02-01', createdAt: at, updatedAt: at };
    const own = kind === 'lab' ? { labs: [{ ...visit, testName: 'CBC' }] } : { visits: [visit] };
    await show([PAPU, PUMA], { papu: EMPTY, puma: { ...EMPTY, ...own } });
    await fireEvent.press(screen.getByText(title));
    expect(mockNavigate.mock.calls).toEqual([[dogPage('puma', kind)]]);
  });

  it.each(TILES)('asks which dog on an empty %s tile', async (title, kind) => {
    await show([PAPU, PUMA], { papu: EMPTY, puma: EMPTY });
    await fireEvent.press(screen.getByText(title));
    expect(screen.getByRole('header', { name: 'Which pet?' })).toBeTruthy();
    expect(mockNavigate).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Puma' }));
    expect(mockNavigate.mock.calls).toEqual([[dogPage('puma', kind)]]);
    expect(screen.queryByText('Which pet?')).toBeNull();
  });

  it('opens the only dog from an empty tile', async () => {
    await show([PAPU], { papu: EMPTY });
    await fireEvent.press(screen.getByText('Lab results'));
    expect(mockNavigate.mock.calls).toEqual([[dogPage('papu', 'lab')]]);
  });

  it('opens the weight section of the dog tapped in the trend', async () => {
    await show([PAPU, PUMA], { papu: EMPTY, puma: EMPTY });
    await fireEvent.press(screen.getByRole('button', { name: /^Puma\s*No weight yet$/ }));
    expect(mockNavigate.mock.calls).toEqual([[dogPage('puma', 'weight')]]);
  });

  it('shows the newest weight on the card and in the trend', async () => {
    const weights = [
      { id: '2026-02-01', date: '2026-02-01', weightKg: 12.5, createdAt: at },
      { id: '2026-01-01', date: '2026-01-01', weightKg: 11, createdAt: at },
    ];
    await show([PAPU], { papu: { ...EMPTY, weights } });
    expect(screen.getAllByText('12.5 kg')).toHaveLength(2);
    expect(screen.queryByTestId('sparkline', { includeHiddenElements: true })).toBeNull();
  });

  it('does not cut off several breeds on the dog card', async () => {
    await show([{ ...PAPU, breed: 'Shih Tzu × Poodle' }], { papu: EMPTY });
    expect(screen.getByText('Shih Tzu × Poodle').props.numberOfLines).toBeUndefined();
  });

  it('cuts off no facts on the dog card with 200% text, and gives each tile a full row', async () => {
    setTextScale(2);
    await show([PAPU], { papu: EMPTY });
    for (const text of ['Papu', 'Born', 'No weight yet']) {
      for (const shown of screen.getAllByText(text)) expect(shown.props.numberOfLines).toBeUndefined();
    }
    for (const name of [/^Hospital visits/, /^Emergency/, /^Lab results/, /^Grooming/]) {
      expect(screen.getByRole('button', { name })).toHaveStyle({ flexBasis: '100%' });
    }
  });

  it('confirms a joined dog until Home is left', async () => {
    mockParams = { joined: 'Papu' };
    await show([PAPU], { papu: EMPTY });
    expect(screen.getByText('You joined Papu.')).toBeTruthy();
    expect(mockSetParams).not.toHaveBeenCalled();
    mockLeave();
    expect(mockSetParams.mock.calls).toEqual([[{ joined: undefined }]]);
  });

  it('shows the offline banner', async () => {
    await show([], {}, { offline: true });
    expect(screen.getByText("Offline. Changes save here and sync when you're back.")).toBeTruthy();
  });
});
