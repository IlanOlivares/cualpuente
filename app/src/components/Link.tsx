import type { StyleProp, ViewStyle } from 'react-native';
import { Tap } from './Tap';
import { Words } from './Words';

// A quiet, underlined action. `web` when it leaves the app.
export function Link({ text, onPress, web, style }: { text: string; onPress: () => void; web?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <Tap accessibilityRole={web ? 'link' : 'button'} onPress={onPress} style={[{ alignSelf: 'flex-start', marginTop: 8 }, style]}>
      <Words soft size={15} style={{ textDecorationLine: 'underline' }}>{text}</Words>
    </Tap>
  );
}
