import type { Writer } from '@/lib/audit';
import { DUE_SOON_DAYS, MAX_INTERVAL_MONTHS } from '@/lib/constants';
import { copy } from '@/lib/copy';
import { addDays, addMonths } from '@/lib/dates';
import {
  changedFields,
  cleanText,
  compactErrors,
  laterDateError,
  pastDateError,
  textErrors,
  type Errors,
} from '@/lib/fields';

import { addRecord, updateRecord } from './store';
import type { Preventive, PreventiveInput } from './types';

export type DueStatus = 'overdue' | 'today' | 'soon' | 'ok';

export function dueStatus(dueDate: string, today: string): DueStatus {
  if (dueDate < today) return 'overdue';
  if (dueDate === today) return 'today';
  return dueDate <= addDays(today, DUE_SOON_DAYS) ? 'soon' : 'ok';
}

const validInterval = (months: number) => Number.isInteger(months) && months >= 1 && months <= MAX_INTERVAL_MONTHS;

// An interval that is still being typed keeps the current date.
export function withNextDue<T extends PreventiveInput>(input: T): T {
  if (!validInterval(input.intervalMonths)) return input;
  return { ...input, nextDueDate: addMonths(input.doneDate, input.intervalMonths) };
}

export function preventiveErrors(input: PreventiveInput, today: string): Errors {
  return compactErrors({
    ...textErrors(input, { name: 60, note: 500 }),
    ...(input.type === 'vaccine' && !cleanText(input.name) && { name: copy.validation.vaccineName }),
    doneDate: pastDateError(input.doneDate, today),
    intervalMonths: validInterval(input.intervalMonths) ? undefined : copy.validation.interval,
    nextDueDate: laterDateError(input.nextDueDate, input.doneDate),
  });
}

function clean(input: PreventiveInput): PreventiveInput {
  return {
    type: input.type,
    name: input.type === 'vaccine' ? cleanText(input.name) : null,
    doneDate: input.doneDate,
    intervalMonths: input.intervalMonths,
    nextDueDate: input.nextDueDate,
    note: cleanText(input.note),
  };
}

// Mark done saves this as a new record, so the old one stays as history.
export function markDoneInput(last: Preventive, today: string): PreventiveInput {
  return {
    type: last.type,
    name: last.name,
    doneDate: today,
    intervalMonths: last.intervalMonths,
    nextDueDate: addMonths(today, last.intervalMonths),
    note: null,
  };
}

export function addPreventive(petId: string, input: PreventiveInput, writer: Writer): Promise<void> {
  return addRecord(petId, 'preventive', clean(input), writer);
}

// saved is the record as it was when the form opened.
export async function updatePreventive(
  petId: string,
  saved: Preventive,
  input: PreventiveInput,
  writer: Writer,
): Promise<void> {
  const changes = changedFields<PreventiveInput>(saved, clean(input));
  if (Object.keys(changes).length > 0) await updateRecord(petId, 'preventive', saved.id, changes, writer);
}
