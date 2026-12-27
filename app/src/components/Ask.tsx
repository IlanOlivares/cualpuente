import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { MODES, ORIGINS, type Mode } from '../shared';
import { locate } from '../data/location';
import { useStore } from '../data/store';
import { color, hairline } from '../theme';
import { Icon } from './Icon';
import { Arrive } from './Motion';
import { Tap } from './Tap';
import { Words } from './Words';

export type Question = 'mode' | 'origin';

export function Option({ title, sub, chosen, onPress, last, disabled }: { title: string; sub?: string; chosen?: boolean; onPress: () => void; last?: boolean; disabled?: boolean }) {
  return (
    <Tap onPress={onPress} disabled={disabled} accessibilityState={{ selected: chosen, disabled }} accessibilityLabel={sub ? `${title}. ${sub}` : title}
      style={[{ minHeight: sub ? 74 : 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, paddingVertical: 10, borderTopWidth: 0.7, borderTopColor: color.line }, last && hairline]}>
      <View style={{ flexShrink: 1 }}>
        <Words size={22} weight={chosen ? 700 : 500} tight={-0.03} lead={1.25}>{title}</Words>
        {sub ? <Words soft size={14}>{sub}</Words> : null}
      </View>
      <Icon name="right" opacity={chosen ? 1 : 0.6} />
    </Tap>
  );
}

const Quiet = ({ text, onPress }: { text: string; onPress: () => void }) => (
  <Tap onPress={onPress} style={{ alignSelf: 'flex-start', marginTop: 8 }}>
    <Words soft size={15} style={{ textDecorationLine: 'underline' }}>{text}</Words>
  </Tap>
);

// The two questions: asked once, and again whenever a choice is tapped.
export function Ask({ question, first, onDone }: { question: Question; first: boolean; onDone: () => void }) {
  const { t, lang, prefs, change, setGeo } = useStore();
  const [failed, setFailed] = useState(false);
  const [looking, setLooking] = useState(false);
  const isMode = question === 'mode';

  const useMine = async () => {
    setLooking(true);
    const place = await locate(true);
    setLooking(false);
    if (!place) { setFailed(true); return; }
    setGeo(place); change({ origin: 'geo' }); onDone();
  };
  const pick = (origin: string | null) => { change({ origin }); onDone(); };

  return (
    <View style={{ flex: 1, paddingTop: 56 }}>
      <Arrive>
        {first ? <Words soft size={13}>{t.step(isMode ? 1 : 2)}</Words> : null}
        <Words accessibilityRole="header" size={41} weight={600} tight={-0.05} lead={1.06} style={{ marginTop: 8 }}>{isMode ? t.modes : t.origins}</Words>
        {isMode ? null : <Words soft size={16} style={{ marginTop: 11 }}>{t.originSub}</Words>}
      </Arrive>
      <View style={{ marginTop: 36 }}>
        {isMode ? (MODES as Mode[]).map((m, i) => (
          <Arrive key={m} order={i + 1}>
            <Option title={t.mode[m]} sub={t.modeSub[m]} chosen={!first && prefs.mode === m} last={i === MODES.length - 1} onPress={() => { change({ mode: m }); onDone(); }} />
          </Arrive>
        )) : (
          <>
            <Arrive order={1}>
              <Tap onPress={useMine} disabled={looking} accessibilityState={{ busy: looking }} style={{ minHeight: 54, borderRadius: 27, backgroundColor: '#ffffff', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12 }}>
                {looking ? <ActivityIndicator color={color.onWhite} accessibilityLabel={t.geo} /> : <Words weight={600} style={{ color: color.onWhite, textAlign: 'center' }}>{t.geo}</Words>}
              </Tap>
              <Words soft size={13} accessibilityLiveRegion="polite" style={{ marginTop: 28, marginBottom: 10 }}>{failed ? t.hintGeoFail : t.zones}</Words>
            </Arrive>
            {ORIGINS.map((o, i) => (
              <Arrive key={o.id} order={i + 2}>
                <Option title={o.name[lang]} chosen={!first && prefs.origin === o.id} last={i === ORIGINS.length - 1} onPress={() => pick(o.id)} />
              </Arrive>
            ))}
            <Quiet text={first ? t.skip : t.noOrigin} onPress={() => pick(null)} />
          </>
        )}
        {first ? null : <Quiet text={t.cancel} onPress={onDone} />}
      </View>
      <Words soft size={13} style={{ marginTop: 'auto', paddingTop: 24 }}>{isMode ? t.remember : t.privacy}</Words>
    </View>
  );
}
