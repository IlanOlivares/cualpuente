import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import type { Sky as SkyColours } from '../readable-sky';

const ease = Easing.inOut(Easing.ease);
// [left, top, radius], as shares of the upper sky and points.
const STARS = [[12, 18, 1.2], [27, 42, 1], [44, 12, 1.4], [58, 33, 1], [71, 9, 1.2], [83, 27, 1], [93, 48, 1.3], [36, 64, 1], [66, 58, 1], [6, 55, 1.2]];

// Goes back and forth between 0 and 1 while `active`, and holds where it is otherwise.
function useDrift(seconds: number, active: boolean) {
  const p = useSharedValue(0);
  useEffect(() => {
    if (!active) { cancelAnimation(p); return; }
    const full = { duration: seconds * 1000, easing: ease };
    p.value = withSequence(
      withTiming(1, { ...full, duration: Math.max(1, seconds * 1000 * (1 - p.value)) }),
      withRepeat(withTiming(0, full), -1, true),
    );
    return () => cancelAnimation(p);
  }, [active, p, seconds]);
  return p;
}

function Light({ id, rgb, alpha, width, height }: { id: string; rgb: string; alpha: number; width: number; height: number }) {
  return (
    <Svg width={width} height={height}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor={rgb} stopOpacity={alpha} />
          <Stop offset="1" stopColor={rgb} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={width / 2} cy={height / 2} rx={width / 2} ry={height / 2} fill={`url(#${id})`} />
    </Svg>
  );
}

// The sky over El Paso right now. Three soft lights move very slowly; only
// opacity and transform change, on the UI thread.
export const Sky = memo(function Sky({ colours, active }: { colours: SkyColours; active: boolean }) {
  const { width, height } = useWindowDimensions();
  const still = useReducedMotion();
  const moving = active && !still;
  const a = useDrift(48, moving), b = useDrift(62, moving), g = useDrift(14, moving), tw = useDrift(7, moving);

  const bloom = Math.max(608, width * 0.95);
  const glowW = Math.max(960, width * 1.5), glowH = 416;
  const { stars } = colours;

  const styleA = useAnimatedStyle(() => ({ transform: [{ translateX: a.value * bloom * 0.22 }, { translateY: a.value * bloom * 0.12 }, { scale: 1 + a.value * 0.15 }] }));
  const styleB = useAnimatedStyle(() => ({ transform: [{ translateX: b.value * bloom * -0.24 }, { translateY: b.value * bloom * -0.14 }, { scale: 1.1 - b.value * 0.15 }] }));
  const styleG = useAnimatedStyle(() => ({ opacity: 0.82 + g.value * 0.18, transform: [{ scaleX: 1 + g.value * 0.08 }, { scaleY: 0.92 + g.value * 0.14 }] }));
  const styleS = useAnimatedStyle(() => ({ opacity: stars * (0.6 + tw.value * 0.4) }));

  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <LinearGradient style={StyleSheet.absoluteFill} colors={[...colours.sky, colours.ground] as unknown as [string, string, ...string[]]} locations={[0, 0.3, 0.57, 0.77, 0.91, 1]} />
      <Animated.View style={[styles.light, { left: width * -0.3, top: height * -0.12 }, styleA]}><Light id="bloomA" rgb={colours.bloom.rgb} alpha={colours.bloom.a} width={bloom} height={bloom} /></Animated.View>
      <Animated.View style={[styles.light, { right: width * -0.38, top: height * 0.22 }, styleB]}><Light id="bloomB" rgb={colours.bloom.rgb} alpha={colours.bloom.a * 0.8} width={bloom} height={bloom} /></Animated.View>
      <Animated.View style={[styles.light, { left: (width - glowW) / 2, top: height * 0.8 - glowH / 2 }, styleG]}><Light id="glow" rgb={colours.glow.rgb} alpha={colours.glow.a} width={glowW} height={glowH} /></Animated.View>
      {stars > 0 && (
        <Animated.View style={[StyleSheet.absoluteFill, styleS]}>
          <Svg width={width} height={height}>{STARS.map(([x, y, r]) => <Circle key={x} cx={(x / 100) * width} cy={(y / 100) * height * 0.55} r={r * 0.75} fill="#ffffff" />)}</Svg>
        </Animated.View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({ light: { position: 'absolute' } });
