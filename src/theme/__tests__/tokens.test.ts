import { contrastRatio, hexToRgb, relativeLuminance } from '../contrast';
import { coatGradients, colors, loginGradients, overlays, type CoatName } from '../tokens';

describe('contrast helper', () => {
  it('computes WCAG contrast for black on white and identical colors', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#FFFFFF', '#ffffff')).toBeCloseTo(1, 5);
    expect(contrastRatio('#fff', '#000')).toBeCloseTo(21, 5);
  });

  it('parses hex colors and rejects malformed values', () => {
    expect(hexToRgb('#2F2928')).toEqual([47, 41, 40]);
    expect(relativeLuminance('#FFFFFF')).toBeCloseTo(1, 5);
    expect(relativeLuminance('#000000')).toBeCloseTo(0, 5);
    expect(() => hexToRgb('#12')).toThrow();
    expect(() => hexToRgb('red')).toThrow();
  });
});

describe('dog card labels', () => {
  const mix = (top: string, alpha: number, base: string) => {
    const [a, b] = [hexToRgb(top), hexToRgb(base)];
    return `#${a
      .map((channel, i) =>
        Math.round(channel * alpha + b[i] * (1 - alpha))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')}`;
  };
  const alphaOf = (color: string) => parseInt(color.slice(7), 16) / 255;

  it.each(Object.entries(coatGradients))('stay readable on the %s strip', (_coat, stops) => {
    for (const stop of stops) {
      const strip = mix(overlays.scrim.slice(0, 7), alphaOf(overlays.scrim), stop);
      const label = mix(overlays.cardText.slice(0, 7), alphaOf(overlays.cardText), strip);
      expect(contrastRatio(label, strip)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('Colicare token palette', () => {
  it('matches Doc 3 Part B §2.1 hexes exactly', () => {
    expect(colors).toEqual({
      bg: '#F6F4F0',
      surface: '#FFFEFC',
      surface2: '#F3F1ED',
      field: '#F8F6F3',
      border: '#ECE9E4',
      edge: '#DEDAD4',
      shade: '#CFCAC3',
      text: '#2A2524',
      textMuted: '#6B6561',
      primary: '#2F2928',
      onPrimary: '#FFFFFF',
      signal: '#D14D56',
      signalInk: '#A3262E',
      signalSoft: '#FBEAEB',
      success: '#2F7D5B',
      successSoft: '#E7F3EC',
      warning: '#9A5B00',
      warningSoft: '#FCF2E3',
      danger: '#B42318',
      dangerSoft: '#FCEBE9',
      focus: '#7D8BA0',
      heart: '#E5757C',
    });
  });

  it('matches Doc 3 §2.3 coat gradients exactly', () => {
    expect(coatGradients).toEqual({
      charcoal: ['#2F2928', '#473B38'],
      berry: ['#8E2733', '#B83A49'],
      sky: ['#3F5878', '#55749A'],
      oak: ['#6B4A2E', '#8A6444'],
      sage: ['#3F5E4A', '#52755D'],
    });
  });

  it('keeps login-only gradient stops in tokens', () => {
    expect(loginGradients.bgGlow).toEqual(['#FFFFFF', '#F7F1EF', '#F4F3EE', '#EDF1F3', '#F3EFF4']);
    expect(loginGradients.panel).toEqual(['#FFFFFF', '#FDFBF9', '#F9F8FA']);
  });
});

interface Pair {
  name: string;
  fg: string;
  bg: string;
  min: number;
}

// Known gap (recorded in the phase ledger): success on success-soft measures 4.38:1, below 4.5,
// while both hexes are fixed by Doc 3. Keep success text off success-soft until the design is amended.
const textPairs: Pair[] = [
  { name: 'text on bg', fg: colors.text, bg: colors.bg, min: 4.5 },
  { name: 'text on surface', fg: colors.text, bg: colors.surface, min: 4.5 },
  { name: 'text on surface-2', fg: colors.text, bg: colors.surface2, min: 4.5 },
  { name: 'text on field', fg: colors.text, bg: colors.field, min: 4.5 },
  { name: 'text-muted on bg', fg: colors.textMuted, bg: colors.bg, min: 4.5 },
  { name: 'text-muted on surface', fg: colors.textMuted, bg: colors.surface, min: 4.5 },
  { name: 'text-muted on surface-2', fg: colors.textMuted, bg: colors.surface2, min: 4.5 },
  { name: 'text-muted on field', fg: colors.textMuted, bg: colors.field, min: 4.5 },
  { name: 'on-primary on primary', fg: colors.onPrimary, bg: colors.primary, min: 4.5 },
  { name: 'on-primary on danger', fg: colors.onPrimary, bg: colors.danger, min: 4.5 },
  { name: 'signal-ink on signal-soft', fg: colors.signalInk, bg: colors.signalSoft, min: 4.5 },
  { name: 'signal-ink on surface', fg: colors.signalInk, bg: colors.surface, min: 4.5 },
  { name: 'signal-ink on bg', fg: colors.signalInk, bg: colors.bg, min: 4.5 },
  { name: 'success on surface', fg: colors.success, bg: colors.surface, min: 4.5 },
  { name: 'warning on warning-soft', fg: colors.warning, bg: colors.warningSoft, min: 4.5 },
  { name: 'warning on surface', fg: colors.warning, bg: colors.surface, min: 4.5 },
  { name: 'danger on danger-soft', fg: colors.danger, bg: colors.dangerSoft, min: 4.5 },
  { name: 'danger on surface', fg: colors.danger, bg: colors.surface, min: 4.5 },
  { name: 'danger on bg', fg: colors.danger, bg: colors.bg, min: 4.5 },
  { name: 'focus ring on bg', fg: colors.focus, bg: colors.bg, min: 3 },
  { name: 'focus ring on surface', fg: colors.focus, bg: colors.surface, min: 3 },
  { name: 'signal icon on surface', fg: colors.signal, bg: colors.surface, min: 3 },
];

describe('WCAG contrast', () => {
  test.each(textPairs)('$name meets $min:1', ({ fg, bg, min }) => {
    expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(min);
  });

  const coatNames = Object.keys(coatGradients) as CoatName[];

  test.each(coatNames)('white card text passes 4.5:1 on both %s gradient stops', (name) => {
    for (const stop of coatGradients[name]) {
      expect(contrastRatio(colors.onPrimary, stop)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
