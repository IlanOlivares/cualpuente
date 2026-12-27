import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { color } from '../theme';
import { Words } from './Words';

// The mark, dot for dot from brand/mark-on-night.svg: [x, y, strength].
const DOTS = [
  [70, 6, 1], [54, 6, 0.84], [38, 6, 0.68],
  [70, 22, 1], [54, 22, 0.84], [38, 22, 0.68], [22, 22, 0.54], [6, 22, 0.42],
  [70, 54, 1], [54, 54, 0.84], [38, 54, 0.68], [22, 54, 0.54],
  [70, 70, 1], [54, 70, 0.84],
];

// The lit dot takes the colour of the best wait. The proportions are the
// guideline's, so the logo keeps one size whatever the text setting.
export function Logo({ lit = color.sun, size = 24 }: { lit?: string; size?: number }) {
  const height = size * 0.967;
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="cuálpuente" style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.27 }}>
      <Svg width={(height * 92) / 76} height={height} viewBox="0 0 92 76" fill="none" style={{ transform: [{ translateY: size * 0.0915 }] }}>
        <Path d="M88 4V72" stroke="#ffffff" strokeWidth={8} strokeLinecap="round" />
        {DOTS.map(([x, y, strength]) => <Circle key={`${x}-${y}`} cx={x} cy={y} r={6} fill="#ffffff" fillOpacity={strength} />)}
        <Circle cx={70} cy={38} r={6.4} fill={lit} />
      </Svg>
      <Words allowFontScaling={false} size={size} weight={600} tight={-0.045} lead={1.25}>
        <Words allowFontScaling={false} size={size} weight={600} tight={-0.045} lead={1.25} style={{ color: 'rgba(255,255,255,0.6)' }}>cuál</Words>puente
      </Words>
    </View>
  );
}
