// Type, colour and spacing, from the site's styles.css (1rem = 16).
import { StyleSheet } from 'react-native';
import type { Status } from './shared';

export const color = {
  night: '#0c1233',
  white: '#ffffff',
  // The site sets secondary text at 0.74. A little stronger here, so it holds
  // 4.5:1 on the app's skies without darkening them more than they need.
  soft: 'rgba(255,255,255,0.84)',
  line: 'rgba(255,255,255,0.16)',
  sun: '#ffc27a',
  onWhite: '#16142a',
};
export const SOFT = 0.84;

export const statusColor: Record<Status, string> = {
  short: '#2fbf7a', medium: '#f5a524', long: '#f0535a', none: 'rgba(255,255,255,0.45)',
};

export const PAD = 28;
export const COLUMN = 416;

export const font = {
  400: 'InterTight_400Regular', 500: 'InterTight_500Medium', 600: 'InterTight_600SemiBold', 700: 'InterTight_700Bold',
} as const;

export const hairline = { borderColor: color.line, borderBottomWidth: Math.max(StyleSheet.hairlineWidth, 0.7) };
