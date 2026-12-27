import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { useVoice } from './Words';

// Anything tappable: at least 48 high, dims while pressed.
export function Tap({ style, ...rest }: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> }) {
  return <Pressable accessibilityLanguage={useVoice()} accessibilityRole="button" {...rest} style={({ pressed }) => [{ minHeight: 48, justifyContent: 'center' }, style, pressed && { opacity: 0.6 }]} />;
}
