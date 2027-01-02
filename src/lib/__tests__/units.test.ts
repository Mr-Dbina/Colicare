import { formatChange, formatWeight, gToKg, kgToLb, lbToKg, roundKg } from '../units';

describe('roundKg', () => {
  it('rounds stored kilograms to two decimals', () => {
    expect(roundKg(12.4)).toBe(12.4);
    expect(roundKg(12.345)).toBe(12.35);
    expect(roundKg(0.005)).toBe(0.01);
  });

  it.each([0, -1, Number.NaN, Number.POSITIVE_INFINITY, '12' as unknown as number])(
    'rejects invalid weight %p',
    (value) => {
      expect(() => roundKg(value)).toThrow(RangeError);
    },
  );
});

describe('unit conversion', () => {
  it('converts kg to lb with 2.20462', () => {
    expect(kgToLb(12.4)).toBeCloseTo(27.3373, 4);
  });

  it('converts lb to kg and rounds to stored 2 decimals', () => {
    expect(lbToKg(27.3)).toBe(12.38);
    expect(lbToKg(1)).toBe(0.45);
  });

  it('rejects invalid values in both directions', () => {
    expect(() => kgToLb(0)).toThrow(RangeError);
    expect(() => lbToKg(-3)).toThrow(RangeError);
    expect(() => lbToKg('abc' as unknown as number)).toThrow(RangeError);
  });
});

describe('formatWeight', () => {
  it('satisfies TEST-6: 12.4 kg shows 12.4 kg and 27.3 lb', () => {
    expect(formatWeight(12.4, 'kg')).toBe('12.4 kg');
    expect(formatWeight(12.4, 'lb')).toBe('27.3 lb');
  });

  it('trims kg to two decimals and always uses one decimal for lb', () => {
    expect(formatWeight(12.456, 'kg')).toBe('12.46 kg');
    expect(formatWeight(12, 'kg')).toBe('12 kg');
    expect(formatWeight(5, 'lb')).toBe('11.0 lb');
  });

  it('defaults to kg and rejects invalid values including text', () => {
    expect(formatWeight(7.25)).toBe('7.25 kg');
    expect(() => formatWeight(0)).toThrow(RangeError);
    expect(() => formatWeight(-2, 'lb')).toThrow(RangeError);
    expect(() => formatWeight('12.4' as unknown as number, 'kg')).toThrow(RangeError);
  });
});

describe('grams', () => {
  it('stores grams to a tenth', () => {
    expect(gToKg(4.56)).toBe(0.0046);
    expect(gToKg(350)).toBe(0.35);
    expect(() => gToKg(0)).toThrow(RangeError);
  });

  it.each([
    [0.0046, 'kg', '4.6 g'],
    [0.0046, 'lb', '4.6 g'],
    [0.95, 'kg', '950 g'],
    [1, 'kg', '1 kg'],
    [0.95, 'lb', '2.1 lb'],
    [1.2, 'g', '1200 g'],
  ] as const)('shows %p kg in %s as %p', (kg, unit, text) => expect(formatWeight(kg, unit)).toBe(text));
});

describe('formatChange', () => {
  it.each([
    [12, 12.4, 'kg', '+0.4 kg'],
    [12.4, 12, 'kg', '−0.4 kg'],
    [12.4, 12.4, 'kg', undefined],
    // Both show as 27.3 lb.
    [12.38, 12.4, 'lb', undefined],
    // 27.3 lb to 27.6 lb, so the change always matches the weights on screen.
    [12.4, 12.5, 'lb', '+0.3 lb'],
    [0.004, 0.0055, 'kg', '+1.5 g'],
    [0.95, 1.2, 'kg', '+0.25 kg'],
  ] as const)('from %p to %p kg in %s is %p', (from, to, unit, text) =>
    expect(formatChange(from, to, unit)).toBe(text),
  );
});
