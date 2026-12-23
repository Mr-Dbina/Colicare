import type { TextStyle } from 'react-native';

export const fontNames = {
  medium: 'Nunito_500Medium',
  bold: 'Nunito_700Bold',
  black: 'Nunito_900Black',
} as const;

export const typography = {
  display: { fontFamily: fontNames.black, fontSize: 30, lineHeight: 36 },
  h1: { fontFamily: fontNames.black, fontSize: 28, lineHeight: 34 },
  h2: { fontFamily: fontNames.black, fontSize: 22, lineHeight: 28 },
  h3: { fontFamily: fontNames.bold, fontSize: 17, lineHeight: 23 },
  body: { fontFamily: fontNames.medium, fontSize: 16, lineHeight: 22 },
  bodyStrong: { fontFamily: fontNames.bold, fontSize: 16, lineHeight: 22 },
  label: { fontFamily: fontNames.bold, fontSize: 13, lineHeight: 18 },
  small: { fontFamily: fontNames.medium, fontSize: 12, lineHeight: 16 },
  overline: {
    fontFamily: fontNames.bold,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
} as const satisfies Record<string, TextStyle>;
