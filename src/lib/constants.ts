export const SEXES = ['male', 'female', 'unknown'] as const;
export const COATS = ['charcoal', 'berry', 'sky', 'oak', 'sage'] as const;
export const PREVENTIVE_TYPES = ['vaccine', 'deworming', 'tick_flea'] as const;
export const VISIT_KINDS = ['hospital', 'emergency', 'grooming'] as const;
export const MEDICINE_ROUTES = ['oral', 'injection', 'topical', 'other'] as const;
export const GROOMING_SERVICES = ['bath', 'haircut', 'nails', 'ears', 'teeth', 'other'] as const;
export const LAB_UNITS = [
  'g/dL',
  'mg/dL',
  'mmol/L',
  'U/L',
  'IU/L',
  'K/uL',
  'M/uL',
  '10^9/L',
  '10^12/L',
  '%',
  'g/L',
  'ng/mL',
  'pg/mL',
  'fL',
  'pg',
  'sec',
  'ratio',
] as const;

export type Sex = (typeof SEXES)[number];
export type Coat = (typeof COATS)[number];
export type PreventiveType = (typeof PREVENTIVE_TYPES)[number];
export type VisitKind = (typeof VISIT_KINDS)[number];
export type MedicineRoute = (typeof MEDICINE_ROUTES)[number];
export type GroomingService = (typeof GROOMING_SERVICES)[number];

export const DEFAULT_INTERVAL_MONTHS: Record<PreventiveType, number> = { vaccine: 12, deworming: 3, tick_flea: 1 };
export const MAX_INTERVAL_MONTHS = 60;
export const DUE_SOON_DAYS = 30;
export const MAX_PETS = 10;
export const MAX_MEDICINES = 10;
export const MAX_WEIGHT_KG = 500;
export const MAX_PHOTO_CHARS = 600_000;
export const REMINDER_HOUR = 9;
// No I, L, O, 0 or 1, which are easy to misread.
export const INVITE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const INVITE_LENGTH = 10;
export const INVITE_TTL_MS = 24 * 60 * 60 * 1000;
