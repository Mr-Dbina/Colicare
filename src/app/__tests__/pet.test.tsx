import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ScrollView } from 'react-native';

import { DialogHost } from '@/components/DialogHost';

import EditDog from '../(app)/pets/[petId]/edit';
import PreventivePage from '../(app)/pets/[petId]/preventive';
import LabPage from '../(app)/pets/[petId]/lab';
import DogPage from '../(app)/pets/[petId]/records';
import VisitPage from '../(app)/pets/[petId]/visit';
import WeightPage from '../(app)/pets/[petId]/weight';

const mockRouter = { back: jest.fn(), navigate: jest.fn(), dismissTo: jest.fn() };
const mockDelete = jest.fn();
const mockRetry = jest.fn();
const mockDeleteRecord = jest.fn();
const mockToast = jest.fn();
let mockParams: object;
const ANA = { uid: 'ana', displayName: 'Ana', email: 'ana@example.com', preferredUnit: 'kg' };
let mockAuth: object;
let mockData: object;

jest.mock('@expo/vector-icons/Ionicons', () => 'Icon');
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => ({ petId: 'papu', ...mockParams }),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 40, bottom: 24 }) }));
jest.mock('@/features/auth/AuthProvider', () => ({ useAuth: () => mockAuth }));
jest.mock('@/features/records/DataProvider', () => ({ useData: () => mockData }));
jest.mock('@/features/pets/pets', () => ({ softDeletePet: (...args: unknown[]) => mockDelete(...args) }));
jest.mock('@/features/records/store', () => ({ deleteRecord: (...args: unknown[]) => mockDeleteRecord(...args) }));
jest.mock('@/features/pets/photo', () => ({}));
jest.mock('@/lib/firebase', () => ({}));
jest.mock('@/components/Toast', () => ({ showToast: (text: string) => mockToast(text) }));

const PAPU = {
  id: 'papu',
  ownerId: 'ana',
  memberUids: ['ana', 'ben'],
  name: 'Papu',
  photoDataUrl: null,
  breed: 'Aspin',
  sex: 'male',
  birthDate: '2022-07-19',
  color: 'Brown',
  microchip: null,
  sterilized: true,
  allergies: 'Chicken',
  conditions: null,
  vetName: null,
  vetPhone: null,
  insurance: null,
  notes: null,
  coat: 'berry',
};
const GONE = 'This pet is no longer available.';
const button = (name: string) => screen.getByRole('button', { name });
const answer = (name: string) => act(async () => fireEvent.press(button(name)));
const page = () => (
  <>
    <DogPage />
    <DialogHost />
  </>
);

beforeEach(() => {
  for (const mock of [...Object.values(mockRouter), mockDelete, mockDeleteRecord, mockRetry, mockToast]) {
    mock.mockReset();
  }
  mockParams = {};
  mockDelete.mockReturnValue(new Promise(() => {}));
  mockAuth = { user: { uid: 'ana' }, profile: ANA, retryProfile: mockRetry };
  mockData = { pets: [PAPU], records: {}, failed: false, offline: false };
});

describe('Dog page', () => {
  it('shows the header and the filled-in basics', async () => {
    mockData = {
      ...mockData,
      records: {
        papu: { preventive: [], visits: [], labs: [], weights: [{ id: 'w', date: '2026-01-01', weightKg: 12.5 }] },
      },
    };
    await render(page());
    expect(screen.getByRole('header', { name: 'Papu' })).toBeTruthy();
    expect(screen.getAllByText('12.5 kg').length).toBeGreaterThan(0);
    expect(screen.getByText('2 of 2 furparents')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Basics' })).toBeTruthy();
    expect(screen.getByLabelText('Birth date: Jul 19, 2022')).toBeTruthy();
    expect(screen.getByLabelText('Sterilized: Yes')).toBeTruthy();
    expect(screen.getByLabelText('Allergies: Chicken')).toBeTruthy();
    expect(screen.queryByText('Microchip')).toBeNull();
  });

  it.each(['preventive', 'grooming', 'emergency', 'hospital', 'lab', 'weight'])(
    'scrolls once to the %s section it was opened for',
    async (section) => {
      const scrollTo = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => {});
      mockParams = { section };
      mockData = { ...mockData, records: { papu: { preventive: [], visits: [], labs: [], weights: [] } } };
      await render(page());
      const layout = (y: number) => ({ nativeEvent: { layout: { x: 0, y, width: 300, height: 100 } } });
      const others = screen.getAllByTestId(/^section-/).filter(({ props }) => props.testID !== `section-${section}`);
      expect(others).toHaveLength(5);
      for (const other of others) expect(other.props.onLayout).toBeUndefined();
      await fireEvent(screen.getByTestId(`section-${section}`), 'layout', layout(640));
      await fireEvent(screen.getByTestId(`section-${section}`), 'layout', layout(900));
      expect(scrollTo.mock.calls).toEqual([[{ y: 640, animated: false }]]);
      scrollTo.mockRestore();
    },
  );

  it('never cuts off text, so large letters stay readable', async () => {
    await render(page());
    for (const text of ['Papu', 'No weight yet', 'Chicken']) {
      expect(screen.getByText(text).props.numberOfLines).toBeUndefined();
    }
  });

  it('opens and closes the Share sheet from the furparents line', async () => {
    await render(page());
    expect(screen.queryByText('Papu · Shared with')).toBeNull();
    await fireEvent.press(button('2 of 2 furparents'));
    expect(screen.getByRole('header', { name: 'Papu · Shared with' })).toBeTruthy();
    await fireEvent.press(button('Close'));
    expect(screen.queryByText('Papu · Shared with')).toBeNull();
  });

  it('opens the form from Edit and from Add details', async () => {
    await render(page());
    await fireEvent.press(button('Edit'));
    await fireEvent.press(button('Add details'));
    const form = { pathname: '/pets/[petId]/edit', params: { petId: 'papu' } };
    expect(mockRouter.navigate.mock.calls).toEqual([[form], [form]]);
  });

  it('asks by name before deleting, and Cancel deletes nothing', async () => {
    await render(page());
    await fireEvent.press(button('Delete Papu'));
    expect(screen.getByRole('header', { name: 'Delete Papu?' })).toBeTruthy();
    expect(screen.getByText(/hidden/)).toBeTruthy();
    await answer('Cancel');
    expect(mockDelete).not.toHaveBeenCalled();
    expect(mockToast).not.toHaveBeenCalled();
    expect(mockRouter.back).not.toHaveBeenCalled();
  });

  // Offline, the delete only settles after reconnecting, so the page must not wait for it.
  it('deletes and closes at once, without flashing the unavailable message', async () => {
    const { rerender } = await render(page());
    await fireEvent.press(button('Delete Papu'));
    await answer('Delete pet');
    expect(mockDelete.mock.calls).toEqual([['papu', ANA]]);
    expect(mockToast.mock.calls).toEqual([['Deleted']]);
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    mockData = { ...mockData, pets: [] };
    await rerender(page());
    expect(screen.queryByText(GONE)).toBeNull();
  });

  it('says so when the server refuses the delete', async () => {
    mockDelete.mockRejectedValue(new Error('denied'));
    await render(page());
    await fireEvent.press(button('Delete Papu'));
    await answer('Delete pet');
    expect(screen.getByRole('header', { name: "Papu wasn't deleted" })).toBeTruthy();
  });

  it('keeps the dog and retries when the profile is missing', async () => {
    mockAuth = { ...mockAuth, profile: undefined };
    await render(page());
    await fireEvent.press(button('Delete Papu'));
    await answer('Delete pet');
    expect(screen.getByText("Papu wasn't deleted")).toBeTruthy();
    expect(screen.getByText("Couldn't load your profile.")).toBeTruthy();
    expect(mockRetry).toHaveBeenCalledTimes(1);
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it('hides Delete from a furparent who does not own the dog', async () => {
    mockAuth = { ...mockAuth, user: { uid: 'ben' } };
    await render(page());
    expect(button('Edit')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Delete/ })).toBeNull();
  });
});

describe('Preventive care on the dog page', () => {
  const shot = (id: string, name: string | null, doneDate: string, nextDueDate: string, more: object = {}) => ({
    id,
    type: 'vaccine',
    name,
    doneDate,
    nextDueDate,
    intervalMonths: 12,
    note: null,
    createdAt: { toMillis: () => 1 },
    updatedAt: { toMillis: () => 1 },
    ...more,
  });
  const open = (preventive: object[]) => {
    mockData = { ...mockData, records: { papu: { preventive, visits: [], labs: [], weights: [] } } };
    return render(page());
  };
  const form = (params: object) => ({ pathname: '/pets/[petId]/preventive', params: { petId: 'papu', ...params } });
  const RABIES = [
    shot('old', 'Rabies', '2019-01-05', '2020-01-05', { note: 'Left leg' }),
    shot('new', 'rabies', '2020-01-05', '2021-01-05'),
  ];

  it('opens the add form with the chosen type', async () => {
    await open([]);
    expect(screen.getAllByText('None yet')).toHaveLength(8);
    await fireEvent.press(button('Add, Deworming'));
    expect(mockRouter.navigate).toHaveBeenCalledWith(form({ type: 'deworming' }));
  });

  it('shows last done, next due and status per vaccine, and opens Mark done', async () => {
    await open([...RABIES, shot('d', 'DHPPi', '2020-02-01', '2099-02-01')]);
    expect(screen.getByText('Last done Jan 5, 2020')).toBeTruthy();
    expect(screen.getByText('Next due Jan 5, 2021')).toBeTruthy();
    expect(screen.getByText('Last done Feb 1, 2020')).toBeTruthy();
    expect(screen.getAllByText('Overdue')).toHaveLength(1);
    await fireEvent.press(button('Mark done, rabies'));
    expect(mockRouter.navigate).toHaveBeenCalledWith(form({ recordId: 'new', mode: 'done' }));
  });

  it('expands the history and opens a record for editing', async () => {
    await open(RABIES);
    expect(screen.queryByText('Left leg')).toBeNull();
    await fireEvent.press(button('Show history (2), rabies'));
    expect(screen.getByText('Left leg')).toBeTruthy();
    await fireEvent.press(button('Edit, Rabies, Jan 5, 2019'));
    expect(mockRouter.navigate).toHaveBeenCalledWith(form({ recordId: 'old' }));
    await fireEvent.press(button('Hide history, rabies'));
    expect(screen.queryByText('Left leg')).toBeNull();
  });

  it('names the record before deleting it, and Cancel keeps it', async () => {
    mockDeleteRecord.mockRejectedValue(new Error('denied'));
    await open(RABIES);
    await fireEvent.press(button('Show history (2), rabies'));
    await fireEvent.press(button('Delete, Rabies, Jan 5, 2019'));
    expect(screen.getByRole('header', { name: 'Delete this record?' })).toBeTruthy();
    expect(screen.getByText(/Rabies, Jan 5, 2019/)).toBeTruthy();
    await answer('Cancel');
    expect(mockDeleteRecord).not.toHaveBeenCalled();
    await fireEvent.press(button('Delete, Rabies, Jan 5, 2019'));
    await answer('Delete record');
    expect(mockDeleteRecord.mock.calls).toEqual([['papu', 'preventive', 'old']]);
    expect(mockToast.mock.calls).toEqual([['Deleted']]);
    expect(screen.getByRole('header', { name: "Rabies wasn't deleted" })).toBeTruthy();
  });
});

describe('Visits on the dog page', () => {
  const at = { toMillis: () => 1 };
  const treatment = { notes: null, clinic: null, doctor: null, treatment: null, outcome: null, followUpDate: null };
  const RASH = { ...treatment, id: 'h1', kind: 'hospital', date: '2020-01-05', reason: 'Rash', medicines: [] };
  const CHECKUP = { ...RASH, id: 'h2', date: '2020-03-05', reason: 'Checkup' };
  const ATE = {
    ...treatment,
    id: 'e',
    kind: 'emergency',
    date: '2020-02-05',
    time: '23:15',
    whatHappened: 'Ate chocolate',
    symptoms: null,
    doctor: 'Dr. Cruz',
    medicines: [
      { name: 'Charcoal', dose: '1 tab', route: 'oral', frequency: null, days: 1, response: 'Calmer' },
      { name: 'Saline', dose: null, route: null, frequency: null, days: null, response: null },
    ],
  };
  const GROOM = {
    id: 'g',
    kind: 'grooming',
    date: '2020-01-01',
    notes: null,
    groomer: 'Paws',
    services: ['bath', 'nails'],
    nextGroomDate: '2020-02-01',
  };
  const open = () => {
    const visits = [RASH, CHECKUP, ATE, GROOM].map((visit) => ({ ...visit, createdAt: at, updatedAt: at }));
    mockData = { ...mockData, records: { papu: { preventive: [], visits, labs: [], weights: [] } } };
    return render(page());
  };
  const form = (params: object) => ({ pathname: '/pets/[petId]/visit', params: { petId: 'papu', ...params } });

  it.each([
    ['Hospital visits', 'hospital'],
    ['Emergency', 'emergency'],
    ['Grooming', 'grooming'],
  ])('opens the add form from %s', async (title, kind) => {
    await open();
    await fireEvent.press(button(`Add, ${title}`));
    expect(mockRouter.navigate).toHaveBeenCalledWith(form({ kind }));
  });

  it('shows the newest visit of each kind and the next groom', async () => {
    await open();
    expect(screen.getByText('Last visit Mar 5, 2020')).toBeTruthy();
    expect(screen.getByText('Checkup')).toBeTruthy();
    expect(screen.queryByText('Rash')).toBeNull();
    expect(screen.getByText('Last groom Jan 1, 2020')).toBeTruthy();
    expect(screen.getByText('Next groom Feb 1, 2020')).toBeTruthy();
    expect(screen.getByText('Overdue')).toBeTruthy();
  });

  it('lists the details and medicines, and hides empty fields', async () => {
    await open();
    await fireEvent.press(button('Show history (1), Emergency'));
    expect(screen.getByText(/^Feb 5, 2020 · 11:15/)).toBeTruthy();
    expect(screen.getByLabelText('Doctor: Dr. Cruz')).toBeTruthy();
    expect(screen.getByText('1 tab · Oral · 1 day')).toBeTruthy();
    expect(screen.getByText('What it did: Calmer')).toBeTruthy();
    expect(screen.getByText('Saline')).toBeTruthy();
    expect(screen.queryByText('Symptoms')).toBeNull();
    await fireEvent.press(button('Show history (1), Grooming'));
    expect(screen.getByLabelText('Services: Bath, Nails')).toBeTruthy();
  });

  it('opens an older visit for editing, and names it before deleting', async () => {
    mockDeleteRecord.mockRejectedValue(new Error('denied'));
    await open();
    await fireEvent.press(button('Show history (2), Hospital visits'));
    await fireEvent.press(button('Edit, Hospital visit, Jan 5, 2020'));
    expect(mockRouter.navigate).toHaveBeenCalledWith(form({ recordId: 'h1' }));
    await fireEvent.press(button('Delete, Hospital visit, Jan 5, 2020'));
    expect(screen.getByText(/Hospital visit, Jan 5, 2020/)).toBeTruthy();
    await answer('Cancel');
    expect(mockDeleteRecord).not.toHaveBeenCalled();
    await fireEvent.press(button('Delete, Hospital visit, Jan 5, 2020'));
    await answer('Delete record');
    expect(mockDeleteRecord.mock.calls).toEqual([['papu', 'visits', 'h1']]);
    expect(mockToast.mock.calls).toEqual([['Deleted']]);
    expect(screen.getByRole('header', { name: "Hospital visit wasn't deleted" })).toBeTruthy();
  });

  it.each([
    [{ kind: 'emergency' }, 'Add emergency'],
    [{ kind: 'nonsense' }, 'Add hospital visit'],
    [{ recordId: 'g' }, 'Edit groom'],
  ])('%p opens "%s"', async (params, title) => {
    await open();
    mockParams = params;
    await render(<VisitPage />);
    expect(screen.getByRole('header', { name: title })).toBeTruthy();
  });

  it('explains a visit that is gone', async () => {
    await open();
    mockParams = { recordId: 'gone' };
    await render(<VisitPage />);
    expect(screen.getByText('This record is no longer available.')).toBeTruthy();
  });
});

describe('Labs and weight on the dog page', () => {
  const at = { toMillis: () => 1 };
  const CBC = { id: 'l1', date: '2020-01-05', testName: 'CBC', value: null, unit: null, referenceRange: null };
  const CREATININE = { ...CBC, id: 'l2', date: '2020-03-05', testName: 'Creatinine', value: '1.2', unit: 'mg/dL' };
  const labs = [
    { ...CBC, note: 'Normal', createdAt: at, updatedAt: at },
    { ...CREATININE, referenceRange: '0.5 to 1.8', note: null, createdAt: at, updatedAt: at },
  ];
  // 13 months, so the first one is past the 12 of the chart.
  const weights = Array.from({ length: 13 }, (_, index) => {
    const date = `${2020 + Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}-05`;
    return { id: date, date, weightKg: 10 + index / 2, note: index === 0 ? 'First' : null };
  });
  const open = (own: object = { labs, weights }) => {
    mockData = { ...mockData, records: { papu: { preventive: [], visits: [], labs: [], weights: [], ...own } } };
    return render(page());
  };
  const form = (page: string, params: object = {}) => ({
    pathname: `/pets/[petId]/${page}`,
    params: { petId: 'papu', ...params },
  });

  it.each([
    ['Lab results', 'lab'],
    ['Weight', 'weight'],
  ])('opens the add form from %s', async (title, page) => {
    await open();
    await fireEvent.press(button(`Add, ${title}`));
    expect(mockRouter.navigate).toHaveBeenCalledWith(form(page));
  });

  it('shows the newest lab result, and the details of all under history', async () => {
    await open();
    expect(screen.getByText('Last result Mar 5, 2020')).toBeTruthy();
    expect(screen.getByText('Creatinine: 1.2 mg/dL')).toBeTruthy();
    expect(screen.queryByText('Normal')).toBeNull();
    await fireEvent.press(button('Show history (2), Lab results'));
    expect(screen.getByLabelText('Reference range: 0.5 to 1.8')).toBeTruthy();
    expect(screen.getByLabelText('Note: Normal')).toBeTruthy();
    expect(screen.getAllByText('Reference range')).toHaveLength(1);
    await fireEvent.press(button('Edit, CBC, Jan 5, 2020'));
    expect(mockRouter.navigate).toHaveBeenCalledWith(form('lab', { recordId: 'l1' }));
  });

  it('charts the last 12 weights with the latest and its change', async () => {
    await open();
    expect(screen.getByText('Latest 16 kg')).toBeTruthy();
    expect(screen.getByText('+0.5 kg since Dec 5, 2020')).toBeTruthy();
    expect(screen.getByLabelText(/^Weight chart, 12 entries\. From 10\.5 kg on Feb 5, 2020/)).toBeTruthy();
  });

  it('lists every weight newest first, and opens one for editing', async () => {
    await open();
    expect(screen.queryByText('First')).toBeNull();
    await fireEvent.press(button('Show history (13), Weight'));
    expect(screen.getByText('First')).toBeTruthy();
    const edits = screen.getAllByRole('button', { name: /^Edit, Weight/ }).map((link) => link.props.accessibilityLabel);
    expect(edits.at(0)).toBe('Edit, Weight, Jan 5, 2021');
    expect(edits.at(-1)).toBe('Edit, Weight, Jan 5, 2020');
    await fireEvent.press(button('Edit, Weight, Jan 5, 2020'));
    expect(mockRouter.navigate).toHaveBeenCalledWith(form('weight', { recordId: '2020-01-05' }));
  });

  it('says so when the weight did not change', async () => {
    await open({ weights: weights.slice(0, 2).map((weight) => ({ ...weight, weightKg: 12 })) });
    expect(screen.getByText('No change since Jan 5, 2020')).toBeTruthy();
  });

  it.each([
    ['Lab results', 2, 'CBC, Jan 5, 2020', 'labs', 'l1', "CBC wasn't deleted"],
    ['Weight', 13, 'Weight, Jan 5, 2020', 'weights', '2020-01-05', "Weight wasn't deleted"],
  ])('names a record of %s before deleting it, and Cancel keeps it', async (title, count, name, sub, id, failed) => {
    mockDeleteRecord.mockRejectedValue(new Error('denied'));
    await open();
    await fireEvent.press(button(`Show history (${count}), ${title}`));
    await fireEvent.press(button(`Delete, ${name}`));
    expect(screen.getByText(new RegExp(name))).toBeTruthy();
    await answer('Cancel');
    expect(mockDeleteRecord).not.toHaveBeenCalled();
    await fireEvent.press(button(`Delete, ${name}`));
    await answer('Delete record');
    expect(mockDeleteRecord.mock.calls).toEqual([['papu', sub, id]]);
    expect(mockToast.mock.calls).toEqual([['Deleted']]);
    expect(screen.getByRole('header', { name: failed })).toBeTruthy();
  });

  it.each([
    [LabPage, {}, 'Add lab result'],
    [LabPage, { recordId: 'l1' }, 'Edit lab result'],
    [WeightPage, {}, 'Add weight'],
    [WeightPage, { recordId: '2020-01-05' }, 'Edit weight'],
  ])('opens the right form (%#)', async (Page, params, title) => {
    await open();
    mockParams = params;
    await render(<Page />);
    expect(screen.getByRole('header', { name: title })).toBeTruthy();
  });

  it.each([LabPage, WeightPage])('explains a record that is gone (%#)', async (Page) => {
    await open();
    mockParams = { recordId: 'gone' };
    await render(<Page />);
    expect(screen.getByText('This record is no longer available.')).toBeTruthy();
  });

  // Without the saved weights the form could not ask before replacing one.
  it('waits for the weights before a new one can be added', async () => {
    await render(<WeightPage />);
    expect(screen.getByLabelText('Loading')).toBeTruthy();
    expect(screen.queryByRole('header', { name: 'Add weight' })).toBeNull();
  });
});

describe('Edited by on the dog page', () => {
  const at = (day: number) => ({ toMillis: () => new Date(2026, 5, day, 9).getTime() });
  const edited = { createdAt: at(1), updatedAt: at(9), updatedByName: 'Ben' };
  const visit = { notes: null, clinic: null, doctor: null, treatment: null, outcome: null, followUpDate: null };

  it.each([
    [
      'preventive',
      'Show history (1), Deworming',
      { type: 'deworming', name: null, doneDate: '2020-01-05', nextDueDate: '2020-04-05', note: null },
    ],
    [
      'visits',
      'Show history (1), Hospital visits',
      { ...visit, kind: 'hospital', date: '2020-01-05', reason: 'Rash', medicines: [] },
    ],
    [
      'labs',
      'Show history (1), Lab results',
      { date: '2020-01-05', testName: 'CBC', value: null, unit: null, referenceRange: null, note: null },
    ],
    ['weights', 'Show history (1), Weight', { date: '2020-01-05', weightKg: 10, note: null }],
  ])('names who changed a record of %s', async (sub, history, record) => {
    const own = { preventive: [], visits: [], labs: [], weights: [], [sub]: [{ id: 'r', ...record, ...edited }] };
    mockData = { ...mockData, records: { papu: own } };
    await render(page());
    await fireEvent.press(button(history));
    expect(screen.getByText('Edited by Ben · Jun 9, 2026')).toBeTruthy();
  });
});

describe('Preventive form page', () => {
  const record = {
    id: 'r',
    type: 'deworming',
    name: null,
    doneDate: '2020-01-05',
    intervalMonths: 3,
    nextDueDate: '2020-04-05',
    note: null,
  };
  it.each([
    [{ type: 'tick_flea' }, 'Add preventive care'],
    [{ type: 'nonsense' }, 'Add preventive care'],
    [{ recordId: 'r' }, 'Edit preventive care'],
    [{ recordId: 'r', mode: 'done' }, 'Mark done'],
  ])('%p opens "%s"', async (params, title) => {
    mockParams = params;
    mockData = { ...mockData, records: { papu: { preventive: [record], visits: [], labs: [], weights: [] } } };
    await render(<PreventivePage />);
    expect(screen.getByRole('header', { name: title })).toBeTruthy();
  });

  it('waits for the records, then explains one that is gone', async () => {
    mockParams = { recordId: 'gone' };
    const { rerender } = await render(<PreventivePage />);
    expect(screen.getByLabelText('Loading')).toBeTruthy();
    mockData = { ...mockData, records: { papu: { preventive: [record], visits: [], labs: [], weights: [] } } };
    await rerender(<PreventivePage />);
    expect(screen.getByText('This record is no longer available.')).toBeTruthy();
    await fireEvent.press(button('Back'));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });
});

describe.each([
  ['Dog page', DogPage],
  ['Edit dog', EditDog],
  ['Preventive form', PreventivePage],
  ['Visit form', VisitPage],
  ['Lab form', LabPage],
  ['Weight form', WeightPage],
])('%s without its dog', (_name, Page) => {
  it('explains a dog that disappears while open, and goes Home', async () => {
    const { rerender } = await render(<Page />);
    expect(screen.queryByText(GONE)).toBeNull();
    mockData = { ...mockData, pets: [] };
    await rerender(<Page />);
    expect(screen.getByText(GONE)).toBeTruthy();
    await fireEvent.press(button('Go home'));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/home');
  });

  it('shows loading, not the message, before the dogs arrive', async () => {
    mockData = { ...mockData, pets: undefined };
    await render(<Page />);
    expect(screen.getByLabelText('Loading')).toBeTruthy();
    expect(screen.queryByText(GONE)).toBeNull();
  });
});
