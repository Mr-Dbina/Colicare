export const colors = {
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
} as const;

export type ColorToken = keyof typeof colors;

// Login-only multi-stop gradients; every other screen uses flat semantic colors.
export const loginGradients = {
  bgGlow: ['#FFFFFF', '#F7F1EF', '#F4F3EE', '#EDF1F3', '#F3EFF4'],
  panel: ['#FFFFFF', '#FDFBF9', '#F9F8FA'],
} as const;

export const coatGradients = {
  charcoal: ['#2F2928', '#473B38'],
  berry: ['#8E2733', '#B83A49'],
  sky: ['#3F5878', '#55749A'],
  oak: ['#6B4A2E', '#8A6444'],
  sage: ['#3F5E4A', '#52755D'],
} as const;

// Tints drawn over a coat gradient or behind a sheet.
export const overlays = {
  scrim: '#00000038',
  ring: '#FFFFFF24',
  cardText: '#FFFFFFD9',
  cardShadow: '#2F29282E',
  backdrop: '#2A252473',
} as const;

export type CoatName = keyof typeof coatGradients;
