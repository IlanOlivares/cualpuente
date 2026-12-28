import { getLinkingURL } from 'expo-linking';
import { getLastNotificationResponse } from 'expo-notifications';
import { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { MOTION_CLIP_X, MOTION_END, openingAt } from '../shared';
import { color } from '../theme';

export type Box = { x: number; y: number; width: number; height: number };

// Once per start, and only when someone opened the app itself: a notification
// or a widget opens one bridge, and a start in the background has no one watching.
let due: boolean | undefined;
export function useOpening() {
  const still = useReducedMotion();
  const [opening, setOpening] = useState(() => {
    due ??= !still && !getLinkingURL() && !getLastNotificationResponse() && AppState.currentState !== 'background';
    return due;
  });
  return { opening, onOpened: () => { due = false; setOpening(false); } };
}

// The mark as the splash screen draws it: 76% of a 120-point square, and as far
// left of the middle as scripts/build-brand.mjs puts it.
const SPLASH = 120, SHARE = 0.76;
const K = (SPLASH * SHARE) / 76; // points per unit of the mark's 92 x 76 box
const WIDE = 92 * K, TALL = 76 * K;
const LEFT = 20 * K; // room for the dots that join from the left
const LEAVE_MS = 450;
const DOTS = openingAt(0);

// The logo's opening. It starts exactly where the splash screen left the mark.
// As soon as there is something to read, the night cover fades and the mark
// moves up to its place in the header, finishing on the way or once there.
export function Opening({ ready, lit, home, onDone }: { ready: boolean; lit: string; home: Box | null; onDone: () => void }) {
  const { width, height } = useWindowDimensions();
  const t = useSharedValue(0);
  const away = useSharedValue(0);
  const [ended, setEnded] = useState(false);
  const [landed, setLanded] = useState(false);

  // Once this is drawn, which is also when the splash screen goes.
  const started = useRef(false);
  const start = () => {
    if (started.current) return;
    started.current = true;
    t.value = withTiming(MOTION_END, { duration: MOTION_END * 1000, easing: Easing.linear }, () => { scheduleOnRN(setEnded, true); });
  };
  const leave = Boolean(home) && (ready || ended);
  useEffect(() => {
    if (leave) away.value = withTiming(1, { duration: LEAVE_MS, easing: Easing.bezier(0.3, 0, 0.1, 1) }, () => { scheduleOnRN(setLanded, true); });
  }, [leave, away]);
  useEffect(() => { if (ended && landed) onDone(); }, [ended, landed, onDone]);

  const x = (width - WIDE) / 2 - SPLASH * SHARE * 0.035, y = (height - TALL) / 2;
  const dx = home ? home.x + home.width / 2 - (x + WIDE / 2) : 0;
  const dy = home ? home.y + home.height / 2 - (y + TALL / 2) : 0;
  const small = home ? home.height / TALL : 1;
  const cover = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - away.value * 1.6) }));
  const place = useAnimatedStyle(() => ({
    transform: [{ translateX: dx * away.value }, { translateY: dy * away.value }, { scale: 1 + (small - 1) * away.value }],
  }));
  const dots = useDerivedValue(() => openingAt(t.value));

  return (
    <View onLayout={start} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: 0, top: 0, width, height }}>
      {/* Reaches above the screen too: iPhone blends what is up there in behind the clock. */}
      <Animated.View style={[StyleSheet.absoluteFill, { top: -height, backgroundColor: color.night }, cover]} />
      <Animated.View style={[{ position: 'absolute', left: x, top: y, width: WIDE, height: TALL }, place]}>
        <View style={{ position: 'absolute', left: -LEFT, top: -2 * K, width: LEFT + MOTION_CLIP_X * K, height: TALL + 4 * K, overflow: 'hidden' }}>
          {DOTS.map((dot, i) => <Car key={i} at={i} y={dot.y} lit={dot.lit ? lit : undefined} dots={dots} />)}
        </View>
        <View style={{ position: 'absolute', left: 84 * K, top: 0, width: 8 * K, height: TALL, borderRadius: 4 * K, backgroundColor: color.white }} />
      </Animated.View>
    </View>
  );
}

function Car({ at, y, lit, dots }: { at: number; y: number; lit?: string; dots: SharedValue<ReturnType<typeof openingAt>> }) {
  const moving = useAnimatedStyle(() => {
    const { x, r, opacity } = dots.value[at];
    return { opacity, transform: [{ translateX: x * K }, { scale: r / 6 }] };
  });
  const colour = useAnimatedStyle(() => ({ backgroundColor: lit ? withTiming(lit, { duration: 500 }) : color.white }), [lit]);
  return <Animated.View style={[{ position: 'absolute', left: LEFT - 6 * K, top: (y - 6 + 2) * K, width: 12 * K, height: 12 * K, borderRadius: 6 * K }, moving, colour]} />;
}
