import { createdAudit, type Writer } from '@/lib/audit';
import { MAX_WEIGHT_KG } from '@/lib/constants';
import { copy } from '@/lib/copy';
import { changedFields, cleanText, compactErrors, pastDateError, textErrors, type Errors } from '@/lib/fields';
import { db, doc, setDoc } from '@/lib/firebase';
import { paths } from '@/lib/paths';
import { formatWeight, gToKg, lbToKg, roundKg, type EntryUnit } from '@/lib/units';

import { updateRecord } from './store';
import type { Weight, WeightInput } from './types';

// Turns typed text into kg. undefined for anything that is not a plain number above 0 and under 500 kg.
export function parseWeightKg(text: string, unit: EntryUnit): number | undefined {
  const value = /^\d*\.?\d+$/.test(text.trim()) ? Number(text) : 0;
  if (value <= 0) return undefined;
  const kg = unit === 'g' ? gToKg(value) : unit === 'lb' ? lbToKg(value) : roundKg(value);
  return kg > 0 && kg < MAX_WEIGHT_KG ? kg : undefined;
}

export function weightErrors(
  input: Omit<WeightInput, 'weightKg'> & { weightKg?: number },
  today: string,
  unit?: EntryUnit,
): Errors {
  return compactErrors({
    ...textErrors(input, { note: 200 }),
    date: pastDateError(input.date, today),
    weightKg: input.weightKg === undefined ? copy.validation.weight(formatWeight(MAX_WEIGHT_KG, unit)) : undefined,
  });
}

// The form asks "Replace the weight?" before it saves over this one.
export function weightOn(weights: Weight[], date: string): Weight | undefined {
  return weights.find((weight) => weight.date === date);
}

// existing is the entry to edit, as it was when the form opened, or the one to replace.
export async function saveWeight(
  petId: string,
  input: WeightInput,
  existing: Weight | undefined,
  writer: Writer,
): Promise<void> {
  const data = { date: input.date, weightKg: input.weightKg, note: cleanText(input.note) };
  if (existing) {
    const changes = changedFields<typeof data>(existing, data);
    if (Object.keys(changes).length > 0) await updateRecord(petId, 'weights', existing.id, changes, writer);
    return;
  }
  await setDoc(doc(db, paths.subDoc(petId, 'weights', input.date)), { ...data, ...createdAudit(writer) });
}
