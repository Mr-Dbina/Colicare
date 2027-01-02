import type { Pet } from '@/features/pets/petSchema';
import { dueStatus, type DueStatus } from '@/features/records/preventive';
import { dueItems, latestWeight, type DueItem, type RecordsByPet } from '@/features/records/selectors';
import type { WeightUnit } from '@/lib/units';

export type VaccineStatus = 'none' | 'overdue' | 'today' | 'upToDate';
export type WidgetPet = {
  id: string;
  name: string;
  weight: string | undefined;
  vaccines: VaccineStatus;
  due: (Pick<DueItem, 'key' | 'care' | 'dueDate' | 'label'> & { status: DueStatus })[];
};

// A pet without a vaccine record is never called up to date, because nobody knows.
export function vaccineStatus(items: DueItem[], today: string): VaccineStatus {
  const statuses = items.filter(({ care }) => care === 'vaccine').map(({ dueDate }) => dueStatus(dueDate, today));
  if (statuses.length === 0) return 'none';
  if (statuses.includes('overdue')) return 'overdue';
  return statuses.includes('today') ? 'today' : 'upToDate';
}

// undefined while the records of a pet are still loading.
export function widgetPets(
  pets: Pet[],
  records: RecordsByPet,
  unit: WeightUnit,
  today: string,
): WidgetPet[] | undefined {
  const rows: WidgetPet[] = [];
  for (const { id, name } of pets) {
    const own = records[id];
    if (!own) return undefined;
    const items = dueItems(own);
    rows.push({
      id,
      name,
      weight: latestWeight(own.weights, unit),
      vaccines: vaccineStatus(items, today),
      due: items
        .map(({ key, care, dueDate, label }) => ({ key, care, dueDate, label, status: dueStatus(dueDate, today) }))
        .sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1)),
    });
  }
  return rows;
}
