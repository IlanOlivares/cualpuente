import { useState } from 'react';
import { View } from 'react-native';
import { hairline } from '../theme';
import { Icon } from './Icon';
import { Tap } from './Tap';
import { Words } from './Words';

// A row that opens to show its text. Anything after the first paragraph is smaller.
export function Fold({ title, children }: { title: string; children: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={hairline}>
      <Tap onPress={() => setOpen(!open)} accessibilityState={{ expanded: open }} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 8 }}>
        <Words soft style={{ flexShrink: 1 }}>{title}</Words><Icon name={open ? 'down' : 'right'} opacity={0.6} />
      </Tap>
      {open ? children.map((text, i) => <Words key={i} soft size={i ? 12 : 14} style={{ paddingBottom: 16 }}>{text}</Words>) : null}
    </View>
  );
}
