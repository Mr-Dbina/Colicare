import { typography } from '../typography';

describe('typography tokens', () => {
  it('matches Doc 3 §3 sizes, line heights, weights and overline tracking', () => {
    expect(typography).toEqual({
      display: { fontFamily: 'Nunito_900Black', fontSize: 30, lineHeight: 36 },
      h1: { fontFamily: 'Nunito_900Black', fontSize: 28, lineHeight: 34 },
      h2: { fontFamily: 'Nunito_900Black', fontSize: 22, lineHeight: 28 },
      h3: { fontFamily: 'Nunito_700Bold', fontSize: 17, lineHeight: 23 },
      body: { fontFamily: 'Nunito_500Medium', fontSize: 16, lineHeight: 22 },
      bodyStrong: { fontFamily: 'Nunito_700Bold', fontSize: 16, lineHeight: 22 },
      label: { fontFamily: 'Nunito_700Bold', fontSize: 13, lineHeight: 18 },
      small: { fontFamily: 'Nunito_500Medium', fontSize: 12, lineHeight: 16 },
      overline: {
        fontFamily: 'Nunito_700Bold',
        fontSize: 10,
        lineHeight: 14,
        letterSpacing: 0.6,
        textTransform: 'uppercase',
      },
    });
  });
});
