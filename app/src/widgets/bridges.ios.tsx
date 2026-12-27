// The iPhone widgets. This function is copied into the widget as text and runs
// there alone: it can use nothing declared outside it, so it only lays out the
// finished words it is given (see answers.ts).
import { AccessoryWidgetBackground, Capsule, Circle, HStack, Link, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  accessibilityElement, accessibilityLabel, containerBackground, fixedSize, font, foregroundStyle, frame, kerning, lineLimit, minimumScaleFactor, offset, opacity, widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { WidgetProps } from './answers';

type Config = { lane?: string | null; area?: string | null };

const Bridges = (props: WidgetProps, environment: WidgetEnvironment<Config>) => {
  'widget';
  const family = environment.widgetFamily;
  const onLock = family === 'accessoryCircular' || family === 'accessoryRectangular';
  const sky = props.sky || ['#070b1f', '#0c1233', '#141b4a', '#1d2460', '#141940'];
  const back = containerBackground(onLock ? '#00000000' : { type: 'linearGradient', colors: sky, startPoint: { x: 0.5, y: 0 }, endPoint: { x: 0.5, y: 1 } }, 'widget');
  const fill = (alignment: 'leading' | 'center') => frame({ maxWidth: Infinity, maxHeight: Infinity, alignment });

  const own = environment.configuration || {};
  const lane = own.lane && own.lane !== 'app' ? own.lane : props.choice?.lane;
  const area = own.area && own.area !== 'app' ? own.area : props.choice?.area;
  const cell = props.cells ? props.cells[`${lane}.${area}`] : undefined;

  const line = (text: string, size: number, weight: 'regular' | 'medium' | 'semibold' | 'bold', strength = 1, tight = 0, least = 0.6) => (
    <Text modifiers={[font({ size, weight }), kerning(tight * size), foregroundStyle('#ffffff'), opacity(strength), lineLimit(1), minimumScaleFactor(least)]}>{text}</Text>
  );
  const dot = (color: string | null | undefined, size: number) => (
    <Circle modifiers={[foregroundStyle(color || '#ffffff'), opacity(color ? 1 : 0.45), frame({ width: size, height: size })]} />
  );

  // The mark, dot for dot from brand/mark-on-night.svg, in its 92 by 76 box.
  const mark = (height: number, lit?: string | null) => {
    const k = height / 76;
    const dots = [
      [70, 6, 1], [54, 6, 0.84], [38, 6, 0.68],
      [70, 22, 1], [54, 22, 0.84], [38, 22, 0.68], [22, 22, 0.54], [6, 22, 0.42],
      [70, 54, 1], [54, 54, 0.84], [38, 54, 0.68], [22, 54, 0.54],
      [70, 70, 1], [54, 70, 0.84],
    ];
    const at = (x: number, y: number, r: number, color: string, strength: number, key: string) => (
      <Circle key={key} modifiers={[foregroundStyle(color), opacity(strength), frame({ width: r * 2 * k, height: r * 2 * k }), offset({ x: (x - r) * k, y: (y - r) * k })]} />
    );
    return (
      <ZStack alignment="topLeading" modifiers={[frame({ width: 92 * k, height: height, alignment: 'topLeading' })]}>
        {dots.map(([x, y, strength]) => at(x, y, 6, '#ffffff', strength, `${x}-${y}`))}
        {at(70, 38, 6.4, lit || '#ffc27a', 1, 'lit')}
        <Capsule modifiers={[foregroundStyle('#ffffff'), frame({ width: 8 * k, height: height }), offset({ x: 84 * k, y: 0 })]} />
      </ZStack>
    );
  };

  if (!cell) {
    const open = props.open || '';
    const side = family === 'accessoryCircular' ? 'center' : 'leading';
    return (
      <VStack alignment={side} spacing={onLock ? 4 : 8} modifiers={[fill(side), back, widgetURL('cualpuente://')]}>
        {mark(onLock ? 16 : 22)}
        {family === 'accessoryCircular' ? null : (
          <Text modifiers={[font({ size: onLock ? 13 : 15, weight: 'medium' }), foregroundStyle('#ffffff'), lineLimit(3), minimumScaleFactor(0.7)]}>{open}</Text>
        )}
      </VStack>
    );
  }

  const whole = [back, widgetURL(cell.url)];
  const spoken = [accessibilityElement('ignore'), accessibilityLabel(cell.say)];
  // An old reading loses its colour: the dot goes grey and the time line comes forward.
  const light = cell.old ? null : cell.dot;
  const read = (size: number) => line(cell.read, size, cell.old ? 'semibold' : 'regular', cell.old ? 1 : 0.84);

  if (family === 'accessoryCircular') {
    return (
      <ZStack modifiers={[...spoken, ...whole]}>
        <AccessoryWidgetBackground />
        <VStack spacing={1} modifiers={[frame({ width: 50 })]}>
          {cell.old ? line(props.old || '', 9, 'bold') : dot(cell.dot, 6)}
          {line(cell.tiny, 16, 'semibold', cell.old ? 0.7 : 1, -0.02, 0.5)}
          {line(cell.at, 10, 'medium', 0.84)}
        </VStack>
      </ZStack>
    );
  }

  if (family === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={1} modifiers={[fill('leading'), ...spoken, ...whole]}>
        {line(cell.name, 18, 'semibold', 1, -0.02)}
        {cell.wait ? (
          <HStack spacing={5}>
            {dot(light, 7)}
            {line(cell.wait, 15, 'medium')}
          </HStack>
        ) : (
          <Text modifiers={[font({ size: 12, weight: 'medium' }), foregroundStyle('#ffffff'), lineLimit(2), fixedSize({ horizontal: false, vertical: true })]}>{cell.under}</Text>
        )}
        {read(12)}
      </VStack>
    );
  }

  const answer = (big: number) => (
    <VStack alignment="leading" spacing={0} modifiers={[fill('leading'), ...spoken]}>
      <HStack spacing={8}>
        {mark(18, light)}
        <Spacer minLength={0} />
        {family === 'systemSmall' ? line(cell.lane, 12, 'medium', 0.84) : null}
      </HStack>
      <Spacer minLength={4} />
      {line(cell.name, big, 'semibold', 1, -0.045, 0.45)}
      {cell.wait ? (
        <HStack spacing={7}>
          {dot(light, 9)}
          {line(cell.wait, 21, 'medium', 1, -0.03)}
        </HStack>
      ) : null}
      {family === 'systemMedium' || !cell.wait ? (
        <Text modifiers={[font({ size: 12, weight: 'medium' }), foregroundStyle('#ffffff'), lineLimit(2), minimumScaleFactor(0.8)]}>{cell.under}</Text>
      ) : null}
      <Spacer minLength={4} />
      {read(12)}
    </VStack>
  );

  if (family !== 'systemMedium') return <VStack modifiers={[fill('leading'), ...whole]}>{answer(34)}</VStack>;

  return (
    <HStack spacing={16} modifiers={[fill('leading'), ...whole]}>
      {answer(32)}
      <VStack alignment="leading" spacing={0} modifiers={[fill('leading')]}>
        {line([cell.lane, cell.area].filter(Boolean).join(' · '), 12, 'medium', 0.84)}
        <Spacer minLength={4} />
        {cell.rows.map((r) => (
          <Link key={r.id} destination={r.url} modifiers={[accessibilityLabel(r.say)]}>
            <HStack spacing={6} modifiers={[frame({ maxWidth: Infinity, minHeight: 44 })]}>
              {dot(cell.old ? null : r.dot, 8)}
              {line(r.name, 15, 'medium', 1, -0.03, 0.8)}
              <Spacer minLength={4} />
              {line(r.time, 15, 'medium', 1, -0.03, 0.8)}
            </HStack>
          </Link>
        ))}
        <Spacer minLength={0} />
      </VStack>
    </HStack>
  );
};

// Before the app has been opened once. Expo bundles this part without the site's
// modules, so the sentence is written here; a test keeps it equal to strings.js.
const first: WidgetProps = { open: 'Abre la app para ver tu puente.' };
export const BestBridge = createWidget<WidgetProps, Config>('BestBridge', Bridges, first);
export const TopBridges = createWidget<WidgetProps, Config>('TopBridges', Bridges, first);
