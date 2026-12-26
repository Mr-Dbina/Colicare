import { copy } from '@/lib/copy';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function emailError(value: string): string | undefined {
  const email = normalizeEmail(value);
  return EMAIL.test(email) && email.length <= 254 ? undefined : copy.validation.email;
}

export function passwordError(value: string): string | undefined {
  return value.length >= 8 && value.length <= 128 ? undefined : copy.validation.password;
}

export function nameError(value: string): string | undefined {
  const { length } = value.trim();
  return length >= 1 && length <= 80 ? undefined : copy.validation.name;
}

export function confirmError(password: string, confirm: string): string | undefined {
  return password === confirm ? undefined : copy.validation.confirm;
}
