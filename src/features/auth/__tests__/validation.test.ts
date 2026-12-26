import { confirmError, emailError, nameError, normalizeEmail, passwordError } from '../validation';

describe('auth validation', () => {
  it('normalizes email spacing and case', () => {
    expect(normalizeEmail('  Me@Example.COM ')).toBe('me@example.com');
  });

  it.each(['', 'me', 'me@', 'me@example', 'a b@example.com', `${'a'.repeat(250)}@b.co`])(
    'rejects email %p',
    (value) => {
      expect(emailError(value)).toBe('Enter a valid email.');
    },
  );

  it('accepts an email with surrounding spaces', () => {
    expect(emailError(' me@example.com ')).toBeUndefined();
  });

  it('accepts passwords of 8 to 128 characters only', () => {
    expect(passwordError('a'.repeat(7))).toBe('Password must be 8 to 128 characters.');
    expect(passwordError('a'.repeat(8))).toBeUndefined();
    expect(passwordError('a'.repeat(128))).toBeUndefined();
    expect(passwordError('a'.repeat(129))).toBe('Password must be 8 to 128 characters.');
  });

  it('accepts names of 1 to 80 characters after trimming', () => {
    expect(nameError('   ')).toBe('Enter a name of 1 to 80 characters.');
    expect(nameError('a'.repeat(81))).toBe('Enter a name of 1 to 80 characters.');
    expect(nameError(' Ana ')).toBeUndefined();
  });

  it('requires both passwords to match', () => {
    expect(confirmError('password1', 'password2')).toBe("Passwords don't match.");
    expect(confirmError('password1', 'password1')).toBeUndefined();
  });
});
