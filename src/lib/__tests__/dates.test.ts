import { addDays, addMonths, ageLabel, formatDate, formatMonth, isValidDateOnly, todayDateOnly } from '../dates';

describe('date-only helpers', () => {
  it('formats today from local parts, never UTC', () => {
    expect(todayDateOnly(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
    expect(todayDateOnly(new Date(2027, 0, 1, 0, 1))).toBe('2027-01-01');
  });

  it('accepts only real YYYY-MM-DD calendar dates', () => {
    expect(isValidDateOnly('2026-07-12')).toBe(true);
    expect(isValidDateOnly('2024-02-29')).toBe(true);
    expect(isValidDateOnly('2026-02-29')).toBe(false);
    expect(isValidDateOnly('2026-99-99')).toBe(false);
    expect(isValidDateOnly('2026-7-12')).toBe(false);
    expect(isValidDateOnly('2026-07-12T00:00:00Z')).toBe(false);
    expect(isValidDateOnly('')).toBe(false);
  });
});

describe('addMonths', () => {
  it('satisfies TEST-2: clamps end of month and handles leap years', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2024-02-29', 12)).toBe('2025-02-28');
    expect(addMonths('2026-07-12', 3)).toBe('2026-10-12');
  });

  it('rolls across years and supports zero or negative months', () => {
    expect(addMonths('2026-11-30', 3)).toBe('2027-02-28');
    expect(addMonths('2024-03-31', -1)).toBe('2024-02-29');
    expect(addMonths('2026-12-31', 0)).toBe('2026-12-31');
  });

  it('rejects invalid inputs', () => {
    expect(() => addMonths('2026-02-30', 1)).toThrow();
    expect(() => addMonths('2026-07-12', 1.5)).toThrow();
  });
});

describe('formatDate', () => {
  it('formats as short month, day, year', () => {
    expect(formatDate('2026-07-12', 'en-US')).toBe('Jul 12, 2026');
  });

  it('rejects invalid dates', () => {
    expect(() => formatDate('2026-13-01', 'en-US')).toThrow();
  });
});

describe('ageLabel', () => {
  const today = '2026-12-24';

  it('returns full years from the last completed year', () => {
    expect(ageLabel('2024-12-24', today)).toBe('2 years');
    expect(ageLabel('2025-12-25', today)).toBe('11 months');
    expect(ageLabel('2025-12-24', today)).toBe('1 year');
  });

  it('uses months under one year and < 1 month for newborns', () => {
    expect(ageLabel('2026-06-24', today)).toBe('6 months');
    expect(ageLabel('2026-11-24', today)).toBe('1 month');
    expect(ageLabel('2026-12-01', today)).toBe('< 1 month');
  });

  it('does not count a leap-day birthday early in a non-leap year', () => {
    expect(ageLabel('2024-02-29', '2025-02-28')).toBe('11 months');
    expect(ageLabel('2024-02-29', '2025-03-01')).toBe('1 year');
  });

  it('returns Age unknown for missing, invalid or future birth dates', () => {
    expect(ageLabel(null, today)).toBe('Age unknown');
    expect(ageLabel(undefined, today)).toBe('Age unknown');
    expect(ageLabel('', today)).toBe('Age unknown');
    expect(ageLabel('2026-02-30', today)).toBe('Age unknown');
    expect(ageLabel('2026-12-25', today)).toBe('Age unknown');
  });
});

it('names the month of a date', () => {
  expect(formatMonth('2026-12-01', 'en-US')).toBe('December 2026');
  expect(formatMonth('2026-01-31', 'en-US')).toBe('January 2026');
});

it('adds days across months and leap days', () => {
  expect(addDays('2026-12-26', 30)).toBe('2027-01-25');
  expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
});
