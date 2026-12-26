const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, monthIndex: number): number {
  const lengths = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return lengths[monthIndex];
}

function parseDateOnly(value: string): { year: number; monthIndex: number; day: number } {
  const match = DATE_RE.exec(value);
  if (!match) throw new Error(`Invalid date-only value: ${value}`);
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (
    year < 1900 ||
    year > 2100 ||
    monthIndex < 0 ||
    monthIndex > 11 ||
    day < 1 ||
    day > daysInMonth(year, monthIndex)
  ) {
    throw new Error(`Invalid date-only value: ${value}`);
  }
  return { year, monthIndex, day };
}

function localDateString(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function todayDateOnly(now: Date = new Date()): string {
  return localDateString(now);
}

export function isValidDateOnly(value: string): boolean {
  try {
    parseDateOnly(value);
    return true;
  } catch {
    return false;
  }
}

// Clamps to the last day of a shorter month: Jan 31 + 1 month = Feb 28 or 29.
export function addMonths(dateOnly: string, months: number): string {
  if (!Number.isInteger(months)) throw new Error(`Invalid month offset: ${months}`);
  const { year, monthIndex, day } = parseDateOnly(dateOnly);
  const totalMonths = year * 12 + monthIndex + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIndex = totalMonths - targetYear * 12;
  const targetDay = Math.min(day, daysInMonth(targetYear, targetMonthIndex));
  return `${String(targetYear).padStart(4, '0')}-${pad2(targetMonthIndex + 1)}-${pad2(targetDay)}`;
}

export function addDays(dateOnly: string, days: number): string {
  const { year, monthIndex, day } = parseDateOnly(dateOnly);
  return localDateString(new Date(year, monthIndex, day + days));
}

export function formatDate(dateOnly: string, locale?: string): string {
  const { year, monthIndex, day } = parseDateOnly(dateOnly);
  return new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric', year: 'numeric' }).format(
    new Date(year, monthIndex, day),
  );
}

export function formatMonth(dateOnly: string, locale?: string): string {
  const { year, monthIndex } = parseDateOnly(dateOnly);
  return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date(year, monthIndex, 1));
}

// time is HH:mm, 24-hour.
export function formatTime(time: string, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(new Date(`2000-01-01T${time}`));
}

function completedMonths(
  from: { year: number; monthIndex: number; day: number },
  to: { year: number; monthIndex: number; day: number },
) {
  let months = (to.year - from.year) * 12 + (to.monthIndex - from.monthIndex);
  if (to.day < from.day) months -= 1;
  return months;
}

// Unknown, invalid and future birth dates show "Age unknown" on cards.
export function ageLabel(birthDate: string | null | undefined, today: string = todayDateOnly()): string {
  if (!birthDate || !isValidDateOnly(birthDate) || !isValidDateOnly(today)) return 'Age unknown';
  const from = parseDateOnly(birthDate);
  const to = parseDateOnly(today);
  const months = completedMonths(from, to);
  if (months < 0) return 'Age unknown';
  if (months < 1) return '< 1 month';
  if (months < 12) return `${months} ${months === 1 ? 'month' : 'months'}`;
  const years = Math.floor(months / 12);
  return `${years} ${years === 1 ? 'year' : 'years'}`;
}
