import Svg, { Path } from 'react-native-svg';

const PATHS = { check: 'M3 7.5 L6 10.5 L11 4', right: 'M5 3 L9 7 L5 11', down: 'M3 5 L7 9 L11 5', back: 'M9 3 L5 7 L9 11', rising: 'M3 10 L10 3 M5 3 H10 V8', falling: 'M3 4 L10 11 M5 11 H10 V6' };

export function Icon({ name, size = 14, opacity = 1 }: { name: keyof typeof PATHS; size?: number; opacity?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 14 14" fill="none" opacity={opacity}>
      <Path d={PATHS[name]} stroke="#ffffff" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
