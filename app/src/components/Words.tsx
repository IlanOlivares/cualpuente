import { createContext, useContext } from 'react';
import { Text, type TextProps } from 'react-native';
import { color, font } from '../theme';

// The voice VoiceOver reads with, which may differ from the phone's language.
export const Voice = createContext<string>('es-MX');
export const useVoice = () => useContext(Voice);

type Props = TextProps & { size?: number; weight?: keyof typeof font; soft?: boolean; tight?: number; lead?: number };

// All text in the app: Inter Tight, white, numbers that line up.
// It grows with the phone's text setting. What is already large grows less, so
// the biggest settings still fit: nothing is set above about 66 points.
// `tight` is letter spacing and `lead` line height, both in ems as on the site.
export function Words({ size = 17, weight = 400, soft, tight = 0, lead = 1.4, style, ...rest }: Props) {
  const voice = useVoice();
  return (
    <Text
      accessibilityLanguage={voice}
      maxFontSizeMultiplier={size > 20 ? Math.max(1.3, 66 / size) : undefined}
      {...rest}
      style={[{
        color: soft ? color.soft : color.white, fontFamily: font[weight], fontSize: size,
        letterSpacing: tight * size, lineHeight: Math.round(size * lead), fontVariant: ['tabular-nums'], includeFontPadding: false,
      }, style]}
    />
  );
}
