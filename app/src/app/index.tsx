import { useIsFocused, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, BackHandler, Platform, RefreshControl, ScrollView, Share, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Answer, nameOf } from '../components/Answer';
import { Ask, type Question } from '../components/Ask';
import { Icon } from '../components/Icon';
import { Link } from '../components/Link';
import { Logo } from '../components/Logo';
import { Arrive, Stage, useGo } from '../components/Motion';
import { Opening, useOpening, type Box } from '../components/Opening';
import { Others } from '../components/Others';
import { Pill } from '../components/Pill';
import { Sky } from '../components/Sky';
import { Tap } from '../components/Tap';
import { Words } from '../components/Words';
import { useStore } from '../data/store';
import { readableSky, type Sky as SkyColours } from '../readable-sky';
import { clock, dur, statusFor, type Status } from '../shared';
import { COLUMN, PAD, color, statusColor } from '../theme';

const SITE = 'https://cualpuente.com/';

export default function Main() {
  const { now } = useStore();
  const minute = Math.floor(now / 60000);
  const colours = useMemo(() => readableSky(new Date(minute * 60000)), [minute]);
  return (
    <View style={{ flex: 1, backgroundColor: colours.ground }}>
      <Stage><Screen colours={colours} /></Stage>
    </View>
  );
}

function Screen({ colours }: { colours: SkyColours }) {
  const { prefs, change } = useStore();
  const [asking, setAsking] = useState<Question | null>(prefs.asked ? null : 'mode');
  const [skyShown, setSkyShown] = useState(true);
  const focused = useIsFocused();
  const go = useGo();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  // The first screen is at least one screen tall, and taller with large text.
  const [first, setFirst] = useState(height);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const show = (q: Question | null) => go(() => { setAsking(q); scroll.current?.scrollTo({ y: 0, animated: false }); });

  const done = () => {
    if (!prefs.asked && asking === 'mode') show('origin');
    else go(() => { change({ asked: true }); setAsking(null); scroll.current?.scrollTo({ y: 0, animated: false }); });
  };

  // Android's back button steps out of a question before it leaves the app.
  useEffect(() => {
    if (!asking || !focused) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!prefs.asked && asking === 'mode') return false;
      show(prefs.asked ? null : 'mode');
      return true;
    });
    return () => sub.remove();
  });

  const { refresh, answer, kind } = useStore();
  const { opening, onOpened } = useOpening();
  const [home, setHome] = useState<Box | null>(null); // where the header's mark is
  const [pulling, setPulling] = useState(false);
  // Held a moment, so a quick refresh is still seen to happen.
  const pull = async () => { setPulling(true); await Promise.all([refresh(), new Promise((r) => setTimeout(r, 700))]); setPulling(false); };
  const lit = !asking && answer ? statusColor[statusFor(answer.best.min) as Status] : undefined;

  return (
    <ScrollView ref={scroll} style={{ flex: 1 }} showsVerticalScrollIndicator={false}
      scrollEventThrottle={100} onScroll={(e) => setSkyShown(e.nativeEvent.contentOffset.y < first * 0.95)}
      refreshControl={asking ? undefined : <RefreshControl refreshing={pulling} onRefresh={pull} tintColor="transparent" progressViewOffset={insets.top} />}>
      <View onLayout={(e) => setFirst(e.nativeEvent.layout.height)} style={{ minHeight: height, paddingTop: Math.max(28, insets.top + 8), paddingBottom: Math.max(20, insets.bottom), paddingHorizontal: PAD }}>
        <View style={{ position: 'absolute', left: 0, right: 0, top: -height, height, backgroundColor: colours.sky[0] }} />
        <Sky colours={colours} active={focused && skyShown} />
        <View style={{ flex: 1, width: '100%', maxWidth: COLUMN, alignSelf: 'center' }}>
          <Logo lit={lit} onPlace={opening ? setHome : undefined} />
          {/* iPhone draws its own spinner behind the sky and the camera; Android's floats above. */}
          {pulling && Platform.OS === 'ios' ? <ActivityIndicator color="#ffffff" style={{ position: 'absolute', right: 0, top: 6 }} /> : null}
          {asking ? <Ask key={asking} question={asking} first={!prefs.asked} onDone={done} /> : <Home onAsk={show} onMore={() => scroll.current?.scrollTo({ y: first - insets.top })} />}
        </View>
        {opening ? <Opening ready={Boolean(asking || kind)} lit={lit || color.sun} home={home} onDone={onOpened} /> : null}
      </View>
      {asking ? null : <More bottom={insets.bottom} />}
    </ScrollView>
  );
}

function Choice({ text, label, onPress }: { text: string; label: string; onPress: () => void }) {
  return (
    <Tap onPress={onPress} accessibilityLabel={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.45)', paddingBottom: 2, flexShrink: 1 }}><Words size={15} weight={500}>{text}</Words></View>
      <Icon name="down" size={12} opacity={0.8} />
    </Tap>
  );
}

function useOpen() {
  const router = useRouter();
  return (id: string) => router.push({ pathname: '/bridge/[id]', params: { id } });
}

function Home({ onAsk, onMore }: { onAsk: (q: Question) => void; onMore: () => void }) {
  const { t, mode, originName, answer } = useStore();
  const open = useOpen();
  return (
    <View style={{ flex: 1 }}>
      <Arrive style={{ marginTop: 14, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 28 }}>
        <Choice text={t.mode[mode]} label={`${t.modes} ${t.mode[mode]}`} onPress={() => onAsk('mode')} />
        <Choice text={originName} label={`${t.origins} ${originName}`} onPress={() => onAsk('origin')} />
      </Arrive>
      <View style={{ flex: 1, minHeight: 336, justifyContent: 'center', paddingTop: 24, paddingBottom: 48 }}><Answer onOpen={open} /></View>
      {answer ? (
        <Tap onPress={onMore} style={{ alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Words soft size={13}>{t.seeOthers}</Words><Icon name="down" size={12} />
        </Tap>
      ) : null}
    </View>
  );
}

// Below the answer: the other bridges, sharing, and the app's other screens.
function More({ bottom }: { bottom: number }) {
  const { t, lang, mode, kind, answer, ranked } = useStore();
  const open = useOpen();
  const router = useRouter();
  if (!kind) return null;
  const best = answer?.best;
  const name = best ? nameOf(best.id, lang) : '';
  const share = () => {
    if (!best) return;
    const none = best.min! <= 2;
    const text = t.shareText(name, none ? t.noLine.toLowerCase() : `${dur(best.min!, lang)} ${t.line(t.lane[mode])}`, [none ? t.lane[mode] : '', best.held ? `(${clock(best.at!, lang)})` : ''].filter(Boolean).join(' ')).replace(/\s+\./, '.');
    Share.share({ message: `${text} ${SITE}` }).catch(() => {});
  };
  return (
    <View style={{ width: '100%', maxWidth: COLUMN + PAD * 2, alignSelf: 'center', paddingHorizontal: PAD, paddingTop: 40, paddingBottom: 48 + bottom, gap: 40 }}>
      {best ? (
        <View>
          <Words accessibilityRole="header" soft size={15} weight={500}>{t.others}</Words>
          <Others rows={ranked.filter((r) => r.id !== best.id)} onOpen={open} />
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {best ? <Pill main text={t.share} onPress={share} /> : null}
        {best ? <Pill text={t.today(name)} onPress={() => open(best.id)} /> : null}
        <Pill text={t.alerts} onPress={() => router.push('/alerts')} />
        <Link text={t.about} onPress={() => router.push('/about')} style={{ width: '100%' }} />
      </View>
    </View>
  );
}
