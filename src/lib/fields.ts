import { copy } from './copy';
import { isValidDateOnly } from './dates';

export type Errors = Record<string, string>;
type Limits = Record<string, number>;

export function cleanText(value: unknown): string | null {
  return typeof value === 'string' ? value.trim() || null : null;
}

// Keeps only the listed fields, trimmed, with empty text saved as null.
export function cleanTexts<L extends Limits>(input: object, limits: L): Record<keyof L, string | null> {
  const values = input as Record<string, unknown>;
  return Object.fromEntries(Object.keys(limits).map((key) => [key, cleanText(values[key])])) as Record<
    keyof L,
    string | null
  >;
}

// An edit sends only these, so two furparents changing different fields keep both changes.
export function changedFields<T extends object>(saved: T, next: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(next).filter(([key, value]) => {
      const old = saved[key as keyof T] ?? null;
      // Lists, such as medicines, are compared by content.
      return value !== old && JSON.stringify(value) !== JSON.stringify(old);
    }),
  ) as Partial<T>;
}

export function textErrors(input: object, limits: Limits): Errors {
  const errors: Errors = {};
  for (const [key, value] of Object.entries(cleanTexts(input, limits))) {
    if (value && value.length > limits[key]) errors[key] = copy.validation.tooLong(limits[key]);
  }
  return errors;
}

export function pastDateError(value: string, today: string): string | undefined {
  if (!isValidDateOnly(value)) return copy.validation.date;
  return value > today ? copy.validation.futureDate : undefined;
}

// For optional dates that cannot come before the record's own date.
export function laterDateError(value: string | null, from: string): string | undefined {
  if (value === null) return undefined;
  if (!isValidDateOnly(value)) return copy.validation.date;
  return value < from ? copy.validation.beforeDate : undefined;
}

export function compactErrors(errors: Record<string, string | undefined>): Errors {
  return Object.fromEntries(Object.entries(errors).filter((entry): entry is [string, string] => Boolean(entry[1])));
}
