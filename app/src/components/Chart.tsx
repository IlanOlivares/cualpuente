import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { chartShape, clock, dur, hourLabel, statusFor, type Status } from '../shared';
import { useStore } from '../data/store';
import { statusColor } from '../theme';
import { Words, useVoice } from './Words';

// The last point's dot reaches past the chart's edge, and a phone clips a
// drawing to its box, so the box is this much wider on each side.
const EDGE = 8;

// Today's readings for one bridge, drawn from the same shape as the site's chart.
export function Chart({ id }: { id: string }) {
  const { recent, kind, mode, lang, t, usualOf } = useStore();
  const voice = useVoice();
  const norm = usualOf(id);
  const shape = chartShape(recent as any, id, mode, norm as any) as any;
  if (!shape || !kind) return <Words soft size={14} style={{ marginTop: 22 }}>{t.chartEmpty}</Words>;

  const { width: W, height: H, base, guides, first, last } = shape;
  const at = (ms: number) => clock(new Date(ms).toISOString(), lang);
  const ticks: string[] = norm ? [0, 6, 12, 18, 24].map(hourLabel) : [at(first.at), at(last.at)];
  return (
    <View style={{ marginTop: 22 }}>
      <View accessible accessibilityLanguage={voice} accessibilityRole="image" accessibilityLabel={last ? t.chartAlt(first.v, last.v) : t.factUsual} style={{ aspectRatio: W / H }}>
        <View style={{ position: 'absolute', top: 0, bottom: 0, left: `${(-EDGE / W) * 100}%`, right: `${(-EDGE / W) * 100}%` }}>
        <Svg width="100%" height="100%" viewBox={`${-EDGE} 0 ${W + EDGE * 2} ${H}`}>
          {guides.map((g: any) => <Path key={g.v} d={`M0 ${g.y.toFixed(1)} H${W}`} stroke="rgba(255,255,255,0.16)" strokeWidth={1} strokeDasharray="2 4" />)}
          <Path d={`M0 ${base} H${W}`} stroke="rgba(255,255,255,0.28)" strokeWidth={1} />
          {shape.usual ? <Path d={shape.usual} fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" /> : null}
          {shape.line ? <Path d={shape.line} fill="none" stroke="#ffffff" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" /> : null}
          {last ? <Circle cx={last.x} cy={last.y} r={5} fill={statusColor[statusFor(last.v) as Status]} stroke="#ffffff" strokeWidth={2} /> : null}
        </Svg>
        </View>
        {[...guides, { v: 0, y: base }].map((g: any) => (
          <View key={g.v} style={{ position: 'absolute', left: 0, bottom: `${(1 - g.y / H) * 100}%` }}>
            <Words soft size={11} lead={1.3} maxFontSizeMultiplier={1.4}>{g.v ? dur(g.v, lang) : t.noLine}</Words>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
        {ticks.map((text, i) => <Words key={i} soft size={12} maxFontSizeMultiplier={norm ? 1.3 : undefined}>{text}</Words>)}
      </View>
      {norm ? <Words soft size={12} style={{ marginTop: 11 }}>{t.usualKey[(norm as any).kind as 'wk']}</Words> : null}
    </View>
  );
}
