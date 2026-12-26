import type { Writer } from '@/lib/audit';
import { copy } from '@/lib/copy';
import {
  changedFields,
  cleanText,
  cleanTexts,
  compactErrors,
  pastDateError,
  textErrors,
  type Errors,
} from '@/lib/fields';

import { addRecord, updateRecord } from './store';
import type { Lab, LabInput } from './types';

const TEXT_LIMITS = { testName: 80, value: 40, unit: 20, referenceRange: 40, note: 500 };

export function labErrors(input: LabInput, today: string): Errors {
  return compactErrors({
    ...textErrors(input, TEXT_LIMITS),
    ...(!cleanText(input.testName) && { testName: copy.validation.testName }),
    date: pastDateError(input.date, today),
  });
}

function clean(input: LabInput) {
  return { date: input.date, ...cleanTexts(input, TEXT_LIMITS) };
}

export function addLab(petId: string, input: LabInput, writer: Writer): Promise<void> {
  return addRecord(petId, 'labs', clean(input), writer);
}

// lab is the record as it was when the form opened.
export async function updateLab(petId: string, lab: Lab, input: LabInput, writer: Writer): Promise<void> {
  const changes = changedFields(clean(lab), clean(input));
  if (Object.keys(changes).length > 0) await updateRecord(petId, 'labs', lab.id, changes, writer);
}
