import { View } from 'react-native';
import { clock, dur, statusFor, tollFor, type Row, type Status } from '../shared';
import { useStore } from '../data/store';
import { color, hairline } from '../theme';
import { nameOf } from './Answer';
import { Dot } from './Dot';
import { Icon } from './Icon';
import { Tap } from './Tap';
import { Words } from './Words';

// The other bridges, best first. Tap one for its details.
export function Others({ rows, onOpen }: { rows: Row[]; onOpen: (id: string) => void }) {
  const { t, lang, origin, mode } = useStore();
  return (
    <View style={{ marginTop: 14, borderTopWidth: 0.7, borderTopColor: color.line }}>
      {rows.map((r) => {
        const open = r.min !== null;
        const toll = open ? tollFor(r.id, mode) : null;
        const total = open ? dur(origin ? r.total! : r.min!, lang) : t.state[r.state as 'closed'] || t.state.pending;
        const note = r.held ? t.widgetOld(clock(r.at!, lang)) : toll !== null ? t.tollShort(toll) : '';
        return (
          <Tap key={r.id} onPress={() => onOpen(r.id)} accessibilityLabel={[nameOf(r.id, lang), total, note].filter(Boolean).join('. ')}
            style={[hairline, { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8 }]}>
            <Dot status={statusFor(r.min) as Status} />
            <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 }}>
              <View>
                <Words soft={!open} size={22} weight={500} tight={-0.03} lead={1.25}>{nameOf(r.id, lang)}</Words>
                {note ? <Words soft size={12}>{note}</Words> : null}
              </View>
              <Words soft={!open} size={open ? 22 : 14} weight={open ? 500 : 400} tight={open ? -0.03 : 0} lead={1.25}>{total}</Words>
            </View>
            <Icon name="right" opacity={0.55} />
          </Tap>
        );
      })}
    </View>
  );
}
