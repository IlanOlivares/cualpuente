import { useState } from 'react';
import { Text, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { font } from '../theme';

const TIGHT = -0.055, CAP = 100, FLOOR = 44, PROBE = 100;

// The bridge name, as large as the width allows on one line. It is already
// sized to the screen, so it does not grow again with the text setting.
export function BridgeName({ name, onLayoutReady }: { name: string; onLayoutReady?: () => void }) {
  const [width, setWidth] = useState(0);
  const [natural, setNatural] = useState<{ name: string; width: number } | null>(null);
  const still = useReducedMotion();
  const known = width && natural && natural.name === name ? natural.width : 0;
  const size = known ? Math.min((PROBE * width) / known * 0.97, CAP) : 0;
  const wraps = size > 0 && size < FLOOR;
  const used = wraps ? FLOOR : size;

  return (
    <View style={{ alignSelf: 'stretch', marginTop: 10, minHeight: 60 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={{ position: 'absolute', width: 3000, opacity: 0, alignItems: 'flex-start' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
        <Text key={name} allowFontScaling={false} numberOfLines={1} onLayout={(e) => { setNatural({ name, width: e.nativeEvent.layout.width }); onLayoutReady?.(); }}
          style={{ fontFamily: font[600], fontSize: PROBE, letterSpacing: TIGHT * PROBE }}>{name}</Text>
      </View>
      {used > 0 && (
        <Animated.Text key={name} entering={still ? undefined : FadeInDown.duration(500).withInitialValues({ transform: [{ translateY: used * 0.14 }] })}
          allowFontScaling={false} numberOfLines={wraps ? 3 : 1}
          style={{ color: '#ffffff', textAlign: 'center', fontFamily: font[600], fontSize: used, lineHeight: used * 1.12, letterSpacing: TIGHT * used, includeFontPadding: false }}>
          {name}
        </Animated.Text>
      )}
    </View>
  );
}
