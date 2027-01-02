import { render } from '@testing-library/react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
// The library's own conversion, so a layout it cannot draw fails here.
import { buildWidgetTree } from 'react-native-android-widget/src/api/build-widget-tree';

import type { Pet } from '@/features/pets/petSchema';
import type { PetRecords } from '@/features/records/types';

import { PetWidget, type WidgetState } from '../PetWidget';
import { widgetPets } from '../summary';
import { updateWidget, widgetTask } from '../widget';
import { WidgetSync } from '../WidgetSync';

const mockAuth: { currentUser: { uid: string } | null } = { currentUser: null };
let mockUser: { uid: string } | null;
let mockData: object;
let mockRecords: Record<string, Partial<PetRecords>>;
const mockStop = jest.fn();
const mockWatchPets = jest.fn();

jest.mock('react-native-android-widget', () => ({
  ...jest.requireActual('react-native-android-widget'),
  requestWidgetUpdate: jest.fn(),
}));
jest.mock('@/lib/firebase', () => ({
  // Read late, because the imports run before mockAuth is set.
  get auth() {
    return mockAuth;
  },
  loadProfile: async () => ({ preferredUnit: 'kg' }),
  watchUser: (onChange: (user: unknown) => void) => {
    onChange(mockUser);
    return mockStop;
  },
}));
jest.mock('@/features/pets/pets', () => ({
  watchMyPets: (...args: unknown[]) => {
    mockWatchPets(...args);
    return mockStop;
  },
}));
jest.mock('@/features/records/store', () => ({
  watchSub: (id: string, sub: keyof PetRecords, onRows: (rows: unknown) => void) => {
    onRows(mockRecords[id][sub] ?? []);
    return mockStop;
  },
}));
jest.mock('@/features/records/DataProvider', () => ({ useData: () => mockData }));
jest.mock('@/features/auth/AuthProvider', () => ({ useAuth: () => ({ profile: { preferredUnit: 'kg' } }) }));

const TODAY = '2027-01-02';
const at = { toMillis: () => 1 };
const COLI = { id: 'coli', name: 'Coli' } as Pet;
const NEMO = { id: 'nemo', name: 'Nemo' } as Pet;
const care = (type: string, name: string | null, nextDueDate: string) => ({
  id: `${type}${name}`,
  type,
  name,
  doneDate: '2026-01-01',
  nextDueDate,
  createdAt: at,
});
const own = (...preventive: object[]) =>
  ({ preventive, visits: [], labs: [], weights: [], members: [] }) as unknown as PetRecords;
const status = (...preventive: object[]) => widgetPets([COLI], { coli: own(...preventive) }, 'kg', TODAY)?.[0].vaccines;

// Every text of a widget, in reading order.
function texts(state: WidgetState): string[] {
  type Tree = { props: { text?: string }; children?: Tree[] };
  const walk = ({ props, children = [] }: Tree): string[] => [
    ...(props.text === undefined ? [] : [props.text]),
    ...children.flatMap(walk),
  ];
  return walk(buildWidgetTree(<PetWidget state={state} />) as Tree);
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2027, 0, 2, 12) });
  mockUser = { uid: 'ana' };
  mockAuth.currentUser = mockUser;
  mockRecords = { coli: own(care('vaccine', 'Rabies', '2027-01-01')) };
  mockStop.mockReset();
  mockWatchPets.mockReset().mockImplementation((_uid, onPets) => onPets([COLI]));
  jest.mocked(requestWidgetUpdate).mockReset().mockResolvedValue(undefined);
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('vaccine status', () => {
  it('needs a vaccine record, and every vaccine on time', () => {
    expect(status()).toBe('none');
    expect(status(care('deworming', null, '2027-05-01'))).toBe('none');
    expect(status(care('vaccine', 'Rabies', '2027-05-01'), care('deworming', null, '2026-12-01'))).toBe('upToDate');
    expect(status(care('vaccine', 'Rabies', TODAY))).toBe('today');
    expect(status(care('vaccine', 'Rabies', TODAY), care('vaccine', 'DHPPi', '2027-01-01'))).toBe('overdue');
  });
});

describe('the widget', () => {
  it('shows weight, vaccine status and what is due, soonest first', () => {
    const coli = {
      ...own(
        care('vaccine', 'Rabies', '2027-05-01'),
        care('deworming', null, '2026-12-20'),
        care('tick_flea', null, TODAY),
      ),
      weights: [{ id: 'w', date: '2026-12-01', weightKg: 12.4 }],
    } as unknown as PetRecords;
    const state = widgetPets([COLI, NEMO], { coli, nemo: own() }, 'kg', TODAY);
    expect(texts(state ?? 'failed')).toEqual([
      ...['Coli', '12.4 kg', 'Vaccines up to date'],
      ...['Deworming', 'Overdue · Dec 20, 2026', 'Tick & flea', 'Today', 'Vaccine: Rabies', 'May 1, 2027'],
      ...['Nemo', 'No weight yet', 'No vaccine records'],
    ]);
  });

  it('shows one message without pets, and when signed out', () => {
    expect(texts([])).toEqual(['No pets yet']);
    expect(texts('signedOut')).toEqual(['Open Colicare to log in']);
  });
});

describe('the background update', () => {
  const run = async () => {
    const renderWidget = jest.fn();
    await widgetTask({ widgetAction: 'WIDGET_UPDATE', renderWidget });
    return texts(renderWidget.mock.calls[0][0].props.state);
  };

  it('reads the saved records, works out the status for today, and stops listening', async () => {
    expect(await run()).toEqual([
      ...['Coli', 'No weight yet', 'Vaccine overdue'],
      ...['Vaccine: Rabies', 'Overdue · Jan 1, 2027'],
    ]);
    // The user, the pets, and three lists.
    expect(mockStop).toHaveBeenCalledTimes(5);
  });

  it('shows no pets when signed out, also when that happens while loading', async () => {
    mockAuth.currentUser = null;
    expect(await run()).toEqual(['Open Colicare to log in']);
    mockUser = null;
    expect(await run()).toEqual(['Open Colicare to log in']);
  });

  it('replaces an old status when it cannot read the records', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockWatchPets.mockImplementation((_uid, _onPets, onError) => onError(new Error('denied')));
    expect(await run()).toEqual(['Open Colicare to update']);
  });

  it('draws nothing for a removed widget', async () => {
    const renderWidget = jest.fn();
    await widgetTask({ widgetAction: 'WIDGET_DELETED', renderWidget });
    expect(renderWidget).not.toHaveBeenCalled();
  });
});

describe('WidgetSync', () => {
  it('waits for every pet, then draws only when something changed', async () => {
    mockData = { pets: [COLI, NEMO], records: { coli: own() } };
    const { rerender } = await render(<WidgetSync />);
    expect(requestWidgetUpdate).not.toHaveBeenCalled();
    mockData = { pets: [COLI, NEMO], records: { coli: own(), nemo: own() } };
    await rerender(<WidgetSync />);
    mockData = { pets: [COLI, NEMO], records: { coli: own(), nemo: own() } };
    await rerender(<WidgetSync />);
    expect(requestWidgetUpdate).toHaveBeenCalledTimes(1);
    mockData = { pets: [COLI], records: { coli: own() } };
    await rerender(<WidgetSync />);
    expect(requestWidgetUpdate).toHaveBeenCalledTimes(2);
  });

  it('never breaks the app when the widget fails', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.mocked(requestWidgetUpdate).mockRejectedValue(new Error('not linked'));
    await expect(updateWidget('signedOut')).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalled();
  });
});
