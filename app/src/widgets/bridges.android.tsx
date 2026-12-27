// The Android widgets: the same words as on iPhone (see answers.ts) on a plain
// night square, since Android widgets here have no gradients or drawn shapes.
// Each function is copied into the widget as text and can use nothing outside it.
import { Box, Column, Row, Spacer, Text } from '@expo/ui/jetpack-compose';
import { background, cornerRadius, fillMaxSize, fillMaxWidth, height, openURL, padding, size, width } from '@expo/ui/jetpack-compose/modifiers';
import { createWidget } from 'expo-widgets';
import type { WidgetProps } from './answers';

const Small = (props: WidgetProps) => {
  'widget';
  const cell = props.cells && props.choice ? props.cells[`${props.choice.lane}.${props.choice.area}`] : undefined;
  const soft = '#d6d8de';
  return (
    <Column verticalAlignment="center" modifiers={[fillMaxSize(), background('#0c1233'), cornerRadius(24), padding(16, 12, 16, 12), openURL(cell ? cell.url : 'cualpuente://')]}>
      {cell ? (
        <>
          <Text color={soft} maxLines={1} style={{ fontSize: 12 }}>{cell.lane}</Text>
          <Text color="#ffffff" maxLines={2} style={{ fontSize: 26, fontWeight: 'bold' }}>{cell.name}</Text>
          <Row verticalAlignment="center">
            <Box modifiers={[size(10, 10), cornerRadius(5), background(!cell.old && cell.dot ? cell.dot : '#8a8d9c')]} />
            <Spacer modifiers={[width(7)]} />
            <Text color="#ffffff" maxLines={2} style={{ fontSize: cell.wait ? 20 : 13 }}>{cell.wait || cell.under}</Text>
          </Row>
          <Spacer modifiers={[height(4)]} />
          <Text color={cell.old ? '#ffffff' : soft} maxLines={2} style={{ fontSize: 12, fontWeight: cell.old ? 'bold' : 'normal' }}>{cell.read}</Text>
        </>
      ) : <Text color="#ffffff" style={{ fontSize: 15 }}>{props.open || ''}</Text>}
    </Column>
  );
};

const Medium = (props: WidgetProps) => {
  'widget';
  const cell = props.cells && props.choice ? props.cells[`${props.choice.lane}.${props.choice.area}`] : undefined;
  const soft = '#d6d8de';
  const dot = (color: string | null) => <Box modifiers={[size(10, 10), cornerRadius(5), background(cell && !cell.old && color ? color : '#8a8d9c')]} />;
  return (
    <Column verticalAlignment="center" modifiers={[fillMaxSize(), background('#0c1233'), cornerRadius(24), padding(16, 10, 16, 10), openURL(cell ? cell.url : 'cualpuente://')]}>
      {cell ? (
        <>
          <Text color={soft} maxLines={1} style={{ fontSize: 12 }}>{[cell.lane, cell.area].filter(Boolean).join(' · ')}</Text>
          <Row verticalAlignment="center">
            {dot(cell.dot)}
            <Spacer modifiers={[width(8)]} />
            <Text color="#ffffff" maxLines={1} style={{ fontSize: 24, fontWeight: 'bold' }}>{[cell.name, cell.wait].filter(Boolean).join('  ')}</Text>
          </Row>
          <Text color="#ffffff" maxLines={1} style={{ fontSize: 13 }}>{cell.under}</Text>
          <Spacer modifiers={[height(4)]} />
          {cell.rows.map((r) => (
            <Row key={r.id} verticalAlignment="center" modifiers={[fillMaxWidth(), openURL(r.url)]}>
              {dot(r.dot)}
              <Spacer modifiers={[width(8)]} />
              <Text color="#ffffff" maxLines={1} style={{ fontSize: 15 }}>{`${r.name}  ${r.time}`}</Text>
            </Row>
          ))}
          <Text color={cell.old ? '#ffffff' : soft} maxLines={1} style={{ fontSize: 12, fontWeight: cell.old ? 'bold' : 'normal' }}>{cell.read}</Text>
        </>
      ) : <Text color="#ffffff" style={{ fontSize: 15 }}>{props.open || ''}</Text>}
    </Column>
  );
};

// Before the app has been opened once. Expo bundles this part without the site's
// modules, so the sentence is written here; a test keeps it equal to strings.js.
const first: WidgetProps = { open: 'Abre la app para ver tu puente.' };
export const BestBridge = createWidget<WidgetProps>('BestBridge', Small, first);
export const TopBridges = createWidget<WidgetProps>('TopBridges', Medium, first);
