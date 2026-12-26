import { randomBytes } from 'node:crypto';

import { INVITE_ALPHABET } from '@/lib/constants';

import { generateInviteCode, isInviteCode, normalizeInviteCode } from '../inviteCode';

const mockBytes = jest.fn();
jest.mock('expo-crypto', () => ({ getRandomBytes: (count: number) => mockBytes(count) }));

beforeEach(() => mockBytes.mockReset().mockImplementation((count: number) => randomBytes(count)));

describe('invite codes', () => {
  it('makes valid codes without favoring any letter', () => {
    const counts = new Map<string, number>();
    for (let i = 0; i < 10_000; i += 1) {
      const code = generateInviteCode();
      if (!isInviteCode(code)) throw new Error(`Bad code: ${code}`);
      for (const letter of code) counts.set(letter, (counts.get(letter) ?? 0) + 1);
    }
    const expected = 100_000 / INVITE_ALPHABET.length;
    const chiSquare = [...INVITE_ALPHABET].reduce(
      (sum, letter) => sum + ((counts.get(letter) ?? 0) - expected) ** 2 / expected,
      0,
    );
    // 30 degrees of freedom: a fair generator goes above 80 about twice in a million runs.
    expect(chiSquare).toBeLessThan(80);
  });

  it('skips bytes that would favor the first letters', () => {
    mockBytes.mockReturnValueOnce(new Uint8Array(10).fill(248)).mockReturnValueOnce(new Uint8Array(10).fill(247));
    expect(generateInviteCode()).toBe('9999999999');
  });

  it('cleans typed codes and rejects bad ones', () => {
    expect(normalizeInviteCode(' abcd2-345kj ')).toBe('ABCD2345KJ');
    for (const bad of ['abcd2345kj', 'ABCD2345K', 'ABCD2345KJJ', 'ABCD2345K0', 'ABCD2345KI', 'ABCD-2345K']) {
      expect(isInviteCode(bad)).toBe(false);
    }
  });
});
