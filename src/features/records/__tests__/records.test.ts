import { petErrors, type Pet, type PetInput } from '@/features/pets/petSchema';
import { planReminders } from '@/features/reminders/planner';

import { labErrors } from '../labs';
import { dueStatus, preventiveErrors, withNextDue } from '../preventive';
import {
  comingUp,
  dueItems,
  lastGroom,
  latestByKind,
  latestPreventives,
  preventiveSchedules,
  timeline,
  timelineMonths,
  vaccineNames,
  weightSeries,
} from '../selectors';
import type { EmergencyInput, GroomingInput, Medicine, PetRecords, Preventive, Visit, Weight } from '../types';
import { addMedicine, removeMedicine, visitErrors } from '../visits';
import { parseWeightKg, weightErrors, weightOn } from '../weights';

jest.mock('@/lib/firebase', () => ({}));

const TODAY = '2026-12-26';
const at = (ms: number) => ({ toMillis: () => ms }) as never;
const pet = (id: string, name: string) => ({ id, name }) as Pet;
const shot = (over: Partial<Preventive>) =>
  ({
    id: 'p',
    type: 'vaccine',
    name: 'Rabies',
    doneDate: '2026-01-01',
    intervalMonths: 12,
    createdAt: at(1),
    ...over,
  }) as Preventive;
const groom = (over: object) =>
  ({
    id: 'g',
    kind: 'grooming',
    date: '2026-01-01',
    services: ['bath'],
    nextGroomDate: null,
    updatedAt: at(1),
    createdAt: at(1),
    ...over,
  }) as unknown as Visit;
const records = (over: Partial<PetRecords>): PetRecords => ({
  preventive: [],
  visits: [],
  labs: [],
  weights: [],
  members: [],
  ...over,
});

describe('validation', () => {
  const papu = { name: 'Papu', birthDate: null, sex: 'male', coat: 'oak', photoDataUrl: null } as PetInput;
  const deworming = {
    type: 'deworming',
    name: null,
    doneDate: '2026-12-01',
    intervalMonths: 3,
    nextDueDate: '2027-03-01',
    note: null,
  } as const;
  const medicine: Medicine = { name: 'Saline', dose: null, route: null, frequency: null, days: null, response: null };
  const emergency: EmergencyInput = {
    kind: 'emergency',
    date: '2026-12-01',
    time: '09:30',
    whatHappened: 'Ate something',
    symptoms: null,
    notes: null,
    clinic: null,
    doctor: null,
    treatment: null,
    outcome: null,
    followUpDate: null,
    medicines: [medicine, { ...medicine, response: 'Calmer' }],
  };
  const grooming: GroomingInput = {
    kind: 'grooming',
    date: '2026-12-01',
    notes: null,
    groomer: null,
    services: [],
    nextGroomDate: null,
  };

  it('checks a dog', () => {
    expect(petErrors(papu, TODAY)).toEqual({});
    expect(petErrors({ ...papu, birthDate: TODAY }, TODAY)).toEqual({});
    const bad = {
      ...papu,
      name: ' ',
      birthDate: '2026-12-27',
      breed: 'x'.repeat(61),
      photoDataUrl: 'x'.repeat(600_001),
    };
    expect(Object.keys(petErrors(bad, TODAY)).sort()).toEqual(['birthDate', 'breed', 'name', 'photoDataUrl']);
  });

  it('checks preventive care', () => {
    expect(preventiveErrors(deworming, TODAY)).toEqual({});
    expect(preventiveErrors({ ...deworming, type: 'vaccine', name: ' ' }, TODAY)).toEqual({
      name: 'Enter the vaccine name.',
    });
    const bad = { ...deworming, doneDate: '2026-12-27', nextDueDate: '2026-12-26', intervalMonths: 1.5 };
    expect(Object.keys(preventiveErrors(bad, TODAY)).sort()).toEqual(['doneDate', 'intervalMonths', 'nextDueDate']);
    expect(preventiveErrors({ ...deworming, doneDate: '2026-02-30' }, TODAY)).toHaveProperty('doneDate');
  });

  it('checks an emergency and its medicines', () => {
    expect(visitErrors(emergency, TODAY)).toEqual({});
    expect(visitErrors({ ...emergency, whatHappened: '' }, TODAY)).toEqual({ whatHappened: 'Enter what happened.' });
    expect(visitErrors({ ...emergency, medicines: [{ ...medicine, name: '' }] }, TODAY)).toHaveProperty('medicines');
    expect(visitErrors({ ...emergency, medicines: [{ ...medicine, days: 0 }] }, TODAY)).toHaveProperty('medicines');
    expect(visitErrors({ ...emergency, time: '24:00', followUpDate: '2026-11-30' }, TODAY)).toEqual({
      time: 'Enter a valid time.',
      followUpDate: "This can't be before the record's date.",
    });
  });

  it('stops at 10 medicines', () => {
    const ten = Array.from({ length: 10 }, () => medicine);
    expect(addMedicine(ten)).toHaveLength(10);
    expect(addMedicine(removeMedicine(ten, 0))).toHaveLength(10);
    expect(visitErrors({ ...emergency, medicines: [...ten, medicine] }, TODAY)).toEqual({
      medicines: 'Up to 10 medicines.',
    });
  });

  it('needs a grooming service or a note, and a test name', () => {
    expect(visitErrors(grooming, TODAY)).toHaveProperty('services');
    expect(visitErrors({ ...grooming, notes: 'Home bath' }, TODAY)).toEqual({});
    expect(visitErrors({ ...grooming, services: ['bath'] }, TODAY)).toEqual({});
    const lab = { date: TODAY, testName: ' ', value: null, unit: null, referenceRange: null, note: null };
    expect(labErrors(lab, TODAY)).toEqual({ testName: 'Enter the test name.' });
  });

  it.each([
    ['12.4', 'kg', 12.4],
    [' 12.456 ', 'kg', 12.46],
    ['27.3', 'lb', 12.38],
    ['0', 'kg', undefined],
    ['0.001', 'kg', undefined],
    ['-3', 'kg', undefined],
    ['500', 'kg', undefined],
    ['12,4', 'kg', undefined],
    ['1e2', 'kg', undefined],
    ['abc', 'kg', undefined],
    ['', 'kg', undefined],
  ] as const)('reads the weight %p %s as %p', (text, unit, kg) => {
    expect(parseWeightKg(text, unit)).toBe(kg);
  });

  it('checks a weight entry and finds the one to replace', () => {
    expect(weightErrors({ date: TODAY, weightKg: 12, note: null }, TODAY)).toEqual({});
    expect(weightErrors({ date: TODAY, weightKg: undefined, note: null }, TODAY)).toHaveProperty('weightKg');
    const saved = { date: TODAY } as Weight;
    expect(weightOn([saved], TODAY)).toBe(saved);
    expect(weightOn([saved], '2026-12-25')).toBeUndefined();
  });
});

describe('due dates', () => {
  it.each([
    ['2026-12-25', 'overdue'],
    ['2026-12-26', 'today'],
    ['2027-01-25', 'soon'],
    ['2027-01-26', 'ok'],
  ])('%s is %s', (date, status) => expect(dueStatus(date, TODAY)).toBe(status));

  it('takes the newest record of a type, and an unsynced one wins a tie', () => {
    const old = shot({ id: 'a', doneDate: '2025-01-01', createdAt: at(9) });
    const synced = shot({ id: 'b', createdAt: at(5) });
    const unsynced = shot({ id: 'c', createdAt: null });
    expect(latestPreventives([old, unsynced, synced]).map(({ id }) => id)).toEqual(['c']);
    expect(latestPreventives([old, synced]).map(({ id }) => id)).toEqual(['b']);
  });

  it('keeps an overdue DHPPi shot after a new Rabies shot', () => {
    const dhppi = shot({ id: 'd', name: 'DHPPi', doneDate: '2025-12-01', nextDueDate: '2026-12-01' });
    const rabies = shot({ id: 'r', doneDate: '2026-12-20', nextDueDate: '2027-12-20' });
    const own = { papu: records({ preventive: [dhppi, rabies] }) };
    expect(comingUp([pet('papu', 'Papu')], own, TODAY)).toMatchObject([
      { label: 'DHPPi', status: 'overdue' },
      { label: 'Rabies', status: 'ok' },
    ]);
  });

  it('treats a vaccine name typed with other capitals or spaces as the same vaccine', () => {
    const typed = shot({ id: 'n', name: ' anti  RABIES ', doneDate: '2026-02-01' });
    expect(latestPreventives([shot({ name: 'Anti Rabies' }), typed]).map(({ id }) => id)).toEqual(['n']);
  });

  it('groups the history of each schedule, newest first', () => {
    const rows = [
      shot({ id: 'old', doneDate: '2025-01-01' }),
      shot({ id: 'dhppi', name: 'DHPPi' }),
      shot({ id: 'new', name: 'rabies' }),
    ];
    expect(preventiveSchedules(rows).map((schedule) => schedule.map(({ id }) => id))).toEqual([
      ['new', 'old'],
      ['dhppi'],
    ]);
  });

  it('offers each saved vaccine name once across dogs, in its newest spelling', () => {
    const own = {
      papu: records({ preventive: [shot({ name: 'rabies', doneDate: '2025-01-01' }), shot({ name: 'DHPPi' })] }),
      puma: records({ preventive: [shot({ name: 'Rabies' }), shot({ type: 'deworming', name: null })] }),
      luca: undefined,
    };
    expect(vaccineNames(own)).toEqual(['DHPPi', 'Rabies']);
  });

  it('fills in the next due date, and leaves it alone while the interval is invalid', () => {
    const input = shot({ doneDate: '2026-01-31', nextDueDate: '2026-05-05', intervalMonths: 1 });
    expect(withNextDue(input).nextDueDate).toBe('2026-02-28');
    for (const intervalMonths of [NaN, 0, 61]) {
      expect(withNextDue({ ...input, intervalMonths }).nextDueDate).toBe('2026-05-05');
    }
  });

  it('takes the last groom by date, then by last edit', () => {
    expect(lastGroom([groom({ id: 'a', updatedAt: at(9) }), groom({ id: 'b', updatedAt: at(2) })])?.id).toBe('a');
    expect(lastGroom([groom({ kind: 'hospital' })])).toBeUndefined();
    expect(dueItems(records({ visits: [groom({})] }))).toEqual([]);
  });

  const both = {
    papu: records({
      preventive: [
        shot({ id: 'old', doneDate: '2025-01-01', nextDueDate: '2026-01-01' }),
        shot({ nextDueDate: '2026-12-20' }),
      ],
      visits: [groom({ nextGroomDate: '2027-01-15' })],
    }),
    puma: records({ preventive: [shot({ nextDueDate: '2026-12-20' })] }),
  };
  const pets = [pet('papu', 'Papu'), pet('puma', 'Puma'), pet('luca', 'Luca')];

  it('lists what is coming up, overdue first, with dogs joined', () => {
    expect(comingUp(pets, both, TODAY)).toEqual([
      {
        care: 'vaccine',
        label: 'Rabies',
        dueDate: '2026-12-20',
        status: 'overdue',
        pets: [
          { id: 'papu', name: 'Papu', recordId: 'p' },
          { id: 'puma', name: 'Puma', recordId: 'p' },
        ],
      },
      {
        care: 'groom',
        label: null,
        dueDate: '2027-01-15',
        status: 'soon',
        pets: [{ id: 'papu', name: 'Papu', recordId: null }],
      },
    ]);
  });

  it('puts grooming after preventive care, even when the groom is overdue', () => {
    const own = {
      papu: records({
        preventive: [shot({ nextDueDate: '2027-12-20' })],
        visits: [groom({ nextGroomDate: '2026-12-01' })],
      }),
    };
    expect(comingUp(pets, own, TODAY).map(({ care }) => care)).toEqual(['vaccine', 'groom']);
  });

  it('plans future reminders at 09:00 on this phone with fixed ids', () => {
    const plans = planReminders(pets, both, new Date(2026, 11, 20, 8, 59));
    expect(plans.map(({ id }) => id)).toEqual(['due_papu_vaccine_rabies', 'due_papu_groom', 'due_puma_vaccine_rabies']);
    expect(plans[0]).toMatchObject({
      at: new Date(2026, 11, 20, 9, 0),
      title: 'Papu has care due today',
      body: 'Vaccine: Rabies',
    });
    expect(planReminders(pets, both, new Date(2026, 11, 20, 9, 0)).map(({ id }) => id)).toEqual(['due_papu_groom']);
  });
});

describe('timeline and charts', () => {
  const weight = (date: string) => ({ id: date, date, createdAt: at(1) }) as unknown as Weight;

  it('merges all dogs, newest first, and gives the newest of each kind', () => {
    const own = {
      papu: records({
        visits: [
          groom({ date: '2026-03-01' }),
          groom({ id: 'e', kind: 'emergency', date: '2026-02-01', createdAt: at(1) }),
        ],
        weights: [weight('2026-01-05')],
      }),
      puma: records({
        labs: [{ id: 'l', date: '2026-02-01', createdAt: at(5) } as never],
        visits: [groom({ id: 'g2', date: '2026-01-01' })],
      }),
    };
    const entries = timeline([pet('papu', 'Papu'), pet('puma', 'Puma')], own);
    expect(entries.map(({ kind, pet: { name } }) => `${name} ${kind}`)).toEqual([
      'Papu grooming',
      'Puma lab',
      'Papu emergency',
      'Papu weight',
      'Puma grooming',
    ]);
    const tiles = latestByKind(entries);
    expect(tiles.grooming?.pet.name).toBe('Papu');
    expect(tiles.hospital).toBeUndefined();
  });

  it('groups by month and keeps the order, also for the same month of another year', () => {
    const dates = ['2026-12-31', '2026-12-01', '2026-11-30', '2025-12-31'];
    const entries = timeline([pet('papu', 'Papu')], { papu: records({ weights: [...dates].reverse().map(weight) }) });
    expect(timelineMonths(entries).map((month) => month.map(({ date }) => date))).toEqual([
      ['2026-12-31', '2026-12-01'],
      ['2026-11-30'],
      ['2025-12-31'],
    ]);
    expect(timelineMonths([])).toEqual([]);
  });

  it('gives the last weights from oldest to newest', () => {
    const all = ['2026-03-01', '2026-01-01', '2026-02-01'].map(weight);
    expect(weightSeries(all, 2).map(({ date }) => date)).toEqual(['2026-02-01', '2026-03-01']);
  });
});
