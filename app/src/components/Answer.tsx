import { View, useWindowDimensions } from 'react-native';
import { BRIDGES, statusFor, waitWords, type Status } from '../shared';
import { besideMine, sayAnswer } from '../say';
import { useStore } from '../data/store';
import { BridgeName } from './BridgeName';
import { Dot } from './Dot';
import { Icon } from './Icon';
import { Link } from './Link';
import { Arrive } from './Motion';
import { Tap } from './Tap';
import { Words, useVoice } from './Words';

export const nameOf = (id: string, lang: 'es' | 'en') => BRIDGES.find((b) => b.id === id)!.name[lang];

// The answer: a name, a number, and very little else.
export function Answer({ onOpen }: { onOpen: (id: string) => void }) {
  const { t, lang, kind, answer, origin, mode, changeOf, freshness } = useStore();
  const { fontScale } = useWindowDimensions();
  const voice = useVoice();
  const center = { textAlign: 'center' } as const;

  if (!answer) {
    const [lead, name, wait] = !kind ? [t.looking, '', ''] : kind === 'failed' ? [t.failLead, t.failName, t.failWait] : [t.noneLead, t.noneName, t.noneWait(t.lane[mode])];
    return (
      <View accessible accessibilityLanguage={voice} accessibilityLiveRegion="polite" accessibilityLabel={[lead, name, wait].filter(Boolean).join('. ')} style={{ alignItems: 'center' }}>
        <Words soft size={16} weight={500} style={center}>{lead}</Words>
        {name ? <BridgeName name={name} /> : null}
        {wait ? <Words size={16} weight={500} style={[center, { marginTop: 24 }]}>{wait}</Words> : null}
      </View>
    );
  }

  const { best } = answer;
  const min = best.min!;
  const name = nameOf(best.id, lang);
  const moved = changeOf(best);
  const moving = moved !== null && Math.abs(moved) >= 5;
  const drive = origin && best.drive ? best.drive : 0;
  const fresh = freshness(best.at);
  const under = min <= 2 ? t.lane[mode] : drive ? t.plusDrive(drive) : t.inLine;
  const say = sayAnswer(lang, name, min, drive, [
    moving ? `${t.trendShort(moved)}.` : '',
    fresh ? (fresh.old ? fresh.text : t.sayFresh(fresh.time)) : '',
  ], answer.isMine);
  const beside = besideMine(answer, lang);

  return (
    <View>
    <Tap onPress={() => onOpen(best.id)} accessibilityLabel={say} style={{ alignItems: 'center' }}>
      <Arrive order={2}><Words soft size={16} weight={500} style={center}>{answer.isMine ? t.mineLead : t.lead}</Words></Arrive>
      <BridgeName name={name} />
      <Arrive order={4} style={{ marginTop: 26, maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 13 }}>
        <Dot status={statusFor(min) as Status} size={13.6} halo />
        <Words size={40} weight={500} tight={-0.045} lead={1.15} style={{ flexShrink: 1 }}>{waitWords(min, lang)}</Words>
        {moving ? <Icon name={moved > 0 ? 'rising' : 'falling'} size={18} /> : null}
      </Arrive>
      <Arrive order={5}><Words size={16} weight={500} style={[center, { marginTop: 8 }]}>{under}</Words></Arrive>
      {fresh ? (
        <Arrive order={6}><Words soft={!fresh.old} weight={fresh.old ? 600 : 400} size={13} style={[center, { marginTop: 24, maxWidth: 256 * fontScale }]}>{fresh.text}</Words></Arrive>
      ) : null}
    </Tap>
    {beside ? <Arrive order={7}><Link text={beside.text} onPress={() => onOpen(beside.id)} style={{ alignSelf: 'center' }} /></Arrive> : null}
    </View>
  );
}
