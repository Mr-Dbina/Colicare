import type { Pet } from '@/features/pets/petSchema';
import type { Audit } from '@/lib/audit';
import type { PreventiveType, VisitKind } from '@/lib/constants';
import type { Timestamp } from '@/lib/firebase';
import { formatWeight, type WeightUnit } from '@/lib/units';

import { dueStatus, type DueStatus } from './preventive';
import type { Lab, PetRecords, Preventive, Visit, Weight } from './types';

export type RecordsByPet = Record<string, PetRecords | undefined>;
export type Care = PreventiveType | 'groom';

// A write the server has not confirmed has no time yet, so it counts as the newest.
const millis = (time: Timestamp | null) => time?.toMillis() ?? Infinity;

export function newestFirst(
  a: { date: string; at: Timestamp | null; id: string },
  b: { date: string; at: Timestamp | null; id: string },
): number {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  const [aTime, bTime] = [millis(a.at), millis(b.at)];
  if (aTime !== bTime) return aTime < bTime ? 1 : -1;
  return a.id < b.id ? 1 : -1;
}

function sortNewest<T extends Audit & { id: string }>(
  rows: T[],
  dateOf: (row: T) => string,
  timeKey: 'createdAt' | 'updatedAt' = 'createdAt',
): T[] {
  const key = (row: T) => ({ date: dateOf(row), at: row[timeKey], id: row.id });
  return [...rows].sort((a, b) => newestFirst(key(a), key(b)));
}

// Each vaccine has its own schedule, so it is told apart by name. Deworming and tick & flea have one each.
export function scheduleKey({ type, name }: Preventive): string {
  return type === 'vaccine' && name ? `vaccine_${name.trim().replace(/\s+/g, ' ').toLowerCase()}` : type;
}

// The records of every schedule, newest first.
export function preventiveSchedules(records: Preventive[]): Preventive[][] {
  const schedules = new Map<string, Preventive[]>();
  for (const record of records) {
    const key = scheduleKey(record);
    schedules.set(key, [...(schedules.get(key) ?? []), record]);
  }
  return [...schedules.values()].map((rows) => sortNewest(rows, (record) => record.doneDate));
}

// The newest record of every schedule. A new Rabies shot never hides an overdue DHPPi shot.
export function latestPreventives(records: Preventive[]): Preventive[] {
  return preventiveSchedules(records).map(([newest]) => newest);
}

// Offered in the form, because another spelling would start a second schedule.
export function vaccineNames(records: RecordsByPet): string[] {
  const all = Object.values(records).flatMap((own) => own?.preventive ?? []);
  return latestPreventives(all)
    .flatMap(({ type, name }) => (type === 'vaccine' && name ? [name] : []))
    .sort();
}

export function visitHistory(visits: Visit[], kind: VisitKind): Visit[] {
  return sortNewest(
    visits.filter((visit) => visit.kind === kind),
    (visit) => visit.date,
    'updatedAt',
  );
}

export function labHistory(labs: Lab[]): Lab[] {
  return sortNewest(labs, (lab) => lab.date);
}

export function lastGroom(visits: Visit[]) {
  const grooms = visits.filter((visit) => visit.kind === 'grooming');
  return sortNewest(grooms, (visit) => visit.date, 'updatedAt').at(0);
}

// key tells schedules of one dog apart. label is the vaccine name. recordId is the preventive record to mark done.
export type DueItem = { key: string; care: Care; dueDate: string; label: string | null; recordId: string | null };

// What is next for one dog. Also drives the reminders.
export function dueItems(records: PetRecords): DueItem[] {
  const items: DueItem[] = latestPreventives(records.preventive).map((record) => ({
    key: scheduleKey(record),
    care: record.type,
    dueDate: record.nextDueDate,
    label: record.name,
    recordId: record.id,
  }));
  const nextGroom = lastGroom(records.visits)?.nextGroomDate;
  if (nextGroom) items.push({ key: 'groom', care: 'groom', dueDate: nextGroom, label: null, recordId: null });
  return items;
}

export type ComingUpRow = Omit<DueItem, 'key' | 'recordId'> & {
  status: DueStatus;
  pets: { id: string; name: string; recordId: string | null }[];
};

// Dogs with the same care on the same day share one row. Preventive care comes before grooming, then overdue first.
export function comingUp(pets: Pet[], records: RecordsByPet, today: string): ComingUpRow[] {
  const rows = new Map<string, ComingUpRow>();
  for (const { id, name } of pets) {
    const own = records[id];
    if (!own) continue;
    for (const { key: schedule, care, dueDate, label, recordId } of dueItems(own)) {
      const key = `${care === 'groom' ? 1 : 0} ${dueDate} ${schedule}`;
      const row = rows.get(key) ?? { care, dueDate, label, status: dueStatus(dueDate, today), pets: [] };
      row.pets.push({ id, name, recordId });
      rows.set(key, row);
    }
  }
  return [...rows.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, row]) => row);
}

export type TimelineEntry = { pet: Pet; date: string } & (
  | { kind: 'preventive'; record: Preventive }
  | { kind: VisitKind; record: Visit }
  | { kind: 'lab'; record: Lab }
  | { kind: 'weight'; record: Weight }
);

export function timeline(pets: Pet[], records: RecordsByPet): TimelineEntry[] {
  const entries = pets.flatMap((pet): TimelineEntry[] => {
    const own = records[pet.id];
    if (!own) return [];
    return [
      ...own.preventive.map((record) => ({ pet, date: record.doneDate, kind: 'preventive' as const, record })),
      ...own.visits.map((record) => ({ pet, date: record.date, kind: record.kind, record })),
      ...own.labs.map((record) => ({ pet, date: record.date, kind: 'lab' as const, record })),
      ...own.weights.map((record) => ({ pet, date: record.date, kind: 'weight' as const, record })),
    ];
  });
  const key = ({ date, record }: TimelineEntry) => ({ date, at: record.createdAt, id: record.id });
  return entries.sort((a, b) => newestFirst(key(a), key(b)));
}

// Splits a timeline by calendar month, in the same order.
export function timelineMonths(entries: TimelineEntry[]): TimelineEntry[][] {
  const months = new Map<string, TimelineEntry[]>();
  for (const entry of entries) {
    const key = entry.date.slice(0, 7);
    const month = months.get(key);
    if (month) month.push(entry);
    else months.set(key, [entry]);
  }
  return [...months.values()];
}

// The newest entry of each kind across all dogs, for the Home tiles.
export function latestByKind(entries: TimelineEntry[]): Partial<Record<TimelineEntry['kind'], TimelineEntry>> {
  const tiles: Partial<Record<TimelineEntry['kind'], TimelineEntry>> = {};
  for (const entry of entries) tiles[entry.kind] ??= entry;
  return tiles;
}

// The newest entries, oldest first.
export function weightSeries(weights: Weight[], count: number): Weight[] {
  return [...weights].sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-count);
}

export function latestWeight(weights: Weight[], unit?: WeightUnit): string | undefined {
  const [latest] = weightSeries(weights, 1);
  return latest && formatWeight(latest.weightKg, unit);
}
