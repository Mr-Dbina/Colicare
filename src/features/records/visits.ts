import type { Writer } from '@/lib/audit';
import { GROOMING_SERVICES, MAX_MEDICINES, type VisitKind } from '@/lib/constants';
import { copy } from '@/lib/copy';
import { AppError } from '@/lib/errors';
import {
  changedFields,
  cleanText,
  cleanTexts,
  compactErrors,
  laterDateError,
  pastDateError,
  textErrors,
  type Errors,
} from '@/lib/fields';

import { addRecord, updateRecord } from './store';
import type { Medicine, Visit, VisitInput } from './types';

const TREATMENT_LIMITS = { notes: 1000, clinic: 100, doctor: 80, treatment: 1000, outcome: 500 };
const TEXT_LIMITS = {
  hospital: { ...TREATMENT_LIMITS, reason: 300 },
  emergency: { ...TREATMENT_LIMITS, whatHappened: 500, symptoms: 500 },
  grooming: { notes: 1000, groomer: 80 },
};
const MEDICINE_LIMITS = { name: 60, dose: 40, frequency: 40, response: 200 };
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const EMPTY_MEDICINE: Medicine = { name: '', dose: null, route: null, frequency: null, days: null, response: null };

// The text fields of each kind in display order. Notes come last, after the dates.
export const VISIT_TEXTS = {
  hospital: ['reason', 'clinic', 'doctor', 'treatment', 'outcome'],
  emergency: ['whatHappened', 'clinic', 'doctor', 'symptoms', 'treatment', 'outcome'],
  grooming: ['groomer'],
} as const;
export type VisitText = (typeof VISIT_TEXTS)[VisitKind][number] | 'notes';

export function visitText(visit: VisitInput, key: VisitText): string {
  return (visit as Partial<Record<VisitText, string | null>>)[key] ?? '';
}

export function newVisit(kind: VisitKind, date: string): VisitInput {
  if (kind === 'grooming') return { kind, date, notes: null, groomer: null, services: [], nextGroomDate: null };
  const treatment = {
    date,
    notes: null,
    clinic: null,
    doctor: null,
    treatment: null,
    outcome: null,
    followUpDate: null,
    medicines: [],
  };
  return kind === 'hospital'
    ? { ...treatment, kind, reason: '' }
    : { ...treatment, kind, time: null, whatHappened: '', symptoms: null };
}

export function addMedicine(medicines: Medicine[]): Medicine[] {
  return medicines.length < MAX_MEDICINES ? [...medicines, EMPTY_MEDICINE] : medicines;
}

export function removeMedicine(medicines: Medicine[], index: number): Medicine[] {
  return medicines.filter((_, position) => position !== index);
}

export function medicineErrors({ days, ...medicine }: Medicine): Errors {
  const validDays = days === null || (Number.isInteger(days) && days >= 1 && days <= 365);
  return compactErrors({
    ...textErrors(medicine, MEDICINE_LIMITS),
    ...(!cleanText(medicine.name) && { name: copy.validation.medicineName }),
    days: validDays ? undefined : copy.validation.medicineDays,
  });
}

export function visitErrors(input: VisitInput, today: string): Errors {
  const errors = { ...textErrors(input, TEXT_LIMITS[input.kind]), date: pastDateError(input.date, today) };
  if (input.kind === 'grooming') {
    const empty = input.services.length === 0 && !cleanText(input.notes);
    return compactErrors({
      ...errors,
      services: empty ? copy.validation.groomingServices : undefined,
      nextGroomDate: laterDateError(input.nextGroomDate, input.date),
    });
  }

  const treatment = {
    ...errors,
    followUpDate: laterDateError(input.followUpDate, input.date),
    medicines:
      input.medicines.length > MAX_MEDICINES
        ? copy.validation.tooManyMedicines
        : input.medicines.some((medicine) => Object.keys(medicineErrors(medicine)).length > 0)
          ? copy.validation.checkMedicines
          : undefined,
  };
  if (input.kind === 'hospital') {
    return compactErrors({ ...treatment, ...(!cleanText(input.reason) && { reason: copy.validation.reason }) });
  }
  return compactErrors({
    ...treatment,
    ...(!cleanText(input.whatHappened) && { whatHappened: copy.validation.whatHappened }),
    time: input.time === null || TIME.test(input.time) ? undefined : copy.validation.time,
  });
}

function clean(input: VisitInput) {
  const { kind, date } = input;
  if (input.kind === 'grooming') {
    const { nextGroomDate } = input;
    // A fixed order, so picking the same services in another order is not a change.
    const services = GROOMING_SERVICES.filter((service) => input.services.includes(service));
    return { kind, date, ...cleanTexts(input, TEXT_LIMITS.grooming), services, nextGroomDate };
  }
  const { followUpDate } = input;
  const medicines = input.medicines.map((medicine) => ({
    ...cleanTexts(medicine, MEDICINE_LIMITS),
    route: medicine.route,
    days: medicine.days,
  }));
  if (input.kind === 'hospital') {
    return { kind, date, ...cleanTexts(input, TEXT_LIMITS.hospital), followUpDate, medicines };
  }
  return { kind, date, time: input.time, ...cleanTexts(input, TEXT_LIMITS.emergency), followUpDate, medicines };
}

export function addVisit(petId: string, input: VisitInput, writer: Writer): Promise<void> {
  return addRecord(petId, 'visits', clean(input), writer);
}

// visit is the record as it was when the form opened.
export async function updateVisit(petId: string, visit: Visit, input: VisitInput, writer: Writer): Promise<void> {
  // The Firestore rules refuse these changes. Failing here explains why, even offline.
  if (input.kind !== visit.kind || input.date !== visit.date) {
    throw new AppError('VALIDATION_ERROR', copy.validation.visitDateLocked);
  }
  const changes = changedFields(clean(visit), clean(input));
  if (Object.keys(changes).length > 0) await updateRecord(petId, 'visits', visit.id, changes, writer);
}
