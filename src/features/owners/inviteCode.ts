import { getRandomBytes } from 'expo-crypto';

import { INVITE_ALPHABET, INVITE_LENGTH } from '@/lib/constants';

// Bytes from here up would make the first letters more likely, so they are skipped.
const LIMIT = 256 - (256 % INVITE_ALPHABET.length);
const FORMAT = new RegExp(`^[${INVITE_ALPHABET}]{${INVITE_LENGTH}}$`);

export function generateInviteCode(): string {
  let code = '';
  while (code.length < INVITE_LENGTH) {
    for (const byte of getRandomBytes(INVITE_LENGTH)) {
      if (byte < LIMIT && code.length < INVITE_LENGTH) code += INVITE_ALPHABET[byte % INVITE_ALPHABET.length];
    }
  }
  return code;
}

export function normalizeInviteCode(text: string): string {
  return text.replace(/[\s-]/g, '').toUpperCase();
}

export function isInviteCode(code: string): boolean {
  return FORMAT.test(code);
}
