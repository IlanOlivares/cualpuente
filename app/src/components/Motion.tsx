import { createContext, useCallback, useContext, useRef, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const curve = Easing.bezier(0.2, 0.7, 0.2, 1);

// One line of a screen, rising into place a moment after the one before it.
export function Arrive({ order = 0, style, children }: { order?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const still = useReducedMotion();
  const entering = still ? undefined : FadeInDown.duration(600).delay(Math.min(order * 45, 400)).easing(curve).withInitialValues({ transform: [{ translateY: 11 }] });
  return <Animated.View entering={entering} style={style}>{children}</Animated.View>;
}

const Go = createContext<(change: () => void) => void>((change) => change());
export const useGo = () => useContext(Go);

// Change screens: the old one leaves quickly, then the new one arrives line by line.
export function Stage({ children }: { children: ReactNode }) {
  const shown = useSharedValue(1);
  const still = useReducedMotion();
  const busy = useRef(false);
  const go = useCallback((change: () => void) => {
    if (still) { change(); return; }
    if (busy.current) return;
    busy.current = true;
    const swap = () => { change(); shown.value = 1; busy.current = false; };
    shown.value = withTiming(0, { duration: 170 }, () => { scheduleOnRN(swap); });
  }, [shown, still]);
  const style = useAnimatedStyle(() => ({ flex: 1, opacity: shown.value, transform: [{ translateY: (1 - shown.value) * -6 }] }));
  return <Go.Provider value={go}><Animated.View style={style}>{children}</Animated.View></Go.Provider>;
}
