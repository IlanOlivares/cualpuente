import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { nameOf } from '../../components/Answer';
import { Chart } from '../../components/Chart';
import { Dot } from '../../components/Dot';
import { Icon } from '../../components/Icon';
import { Arrive } from '../../components/Motion';
import { Tap } from '../../components/Tap';
import { Words } from '../../components/Words';
import { LaneView, useStore } from '../../data/store';
import { readableSky } from '../../readable-sky';
import { BRIDGES, CAMERAS, MODES, T, chartShape, clock, dur, easesAt, hourLabel, hoursText, laneFor, statusFor, tollFor, waitWords, type Lane, type Mode, type Status } from '../../shared';
import { COLUMN, PAD, color, hairline } from '../../theme';

const CAMERA_PAGE = 'https://www.puentesfronterizos.gob.mx/camaras-en-vivo.php';

function Fact({ label, value, status }: { label: string; value: string; status?: Status }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={[hairline, { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 16, paddingVertical: 13 }]}>
      <Words soft>{label}</Words>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flexShrink: 1 }}>
        {status ? <Dot status={status} size={10} /> : null}
        <Words weight={500} style={{ flexShrink: 1 }}>{value}</Words>
      </View>
    </View>
  );
}

function Notice({ title, children }: { title: string; children: string[] }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={hairline}>
      <Tap onPress={() => setOpen(!open)} accessibilityState={{ expanded: open }} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <Words soft style={{ flexShrink: 1 }}>{title}</Words><Icon name={open ? 'down' : 'right'} opacity={0.6} />
      </Tap>
      {open ? children.map((text, i) => <Words key={i} soft size={i ? 12 : 14} style={{ paddingBottom: 16 }}>{text}</Words>) : null}
    </View>
  );
}

// A widget's link names its lane; from inside the app the person's own lane applies.
export default function Bridge() {
  const { id, lane } = useLocalSearchParams<{ id: string; lane?: string }>();
  return <LaneView mode={lane}><Detail id={id} /></LaneView>;
}

function Detail({ id }: { id: string }) {
  const { t, lang, data, kind, ranked, mode, origin, recent, notices, now, changeOf, usualOf, freshness } = useStore();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  if (!BRIDGES.some((b) => b.id === id)) return <Redirect href="/" />;

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const row = ranked.find((r) => r.id === id);
  const raw = data?.bridges[id];
  const norm = usualOf(id) as any;
  const shape = chartShape(recent as any, id, mode, norm) as any;
  const moved = row ? changeOf(row) : null;
  const usualNow = norm ? norm.list[norm.hour] : null;
  const eases = row ? (easesAt(norm, row.min as any) as { h: number; v: number } | null) : null;
  const toll = tollFor(id, mode);
  const fresh = row ? freshness(row.at) : null;
  const notice = raw?.notice || '';
  const spanish = lang === 'es' && notices[id]?.en === notice ? notices[id].es : '';
  const stateWord = (s: string) => t.state[s as 'closed'] || t.state.pending;
  const columns = fontScale > 1.9 ? 1 : fontScale > 1.15 ? 2 : 4;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: readableSky(new Date(now)).ground }} showsVerticalScrollIndicator={false}
      contentContainerStyle={{ width: '100%', maxWidth: COLUMN + PAD * 2, alignSelf: 'center', paddingHorizontal: PAD, paddingTop: insets.top + 4, paddingBottom: insets.bottom + 48 }}>
      <Tap onPress={back} accessibilityLabel={t.back} hitSlop={8} style={{ width: 48, marginLeft: -13, alignItems: 'center' }}><Icon name="back" size={22} /></Tap>
      <Arrive style={{ marginTop: 16 }}>
        <Words accessibilityRole="header" size={28} weight={600} tight={-0.04} lead={1.2}>{t.today(nameOf(id, lang))}</Words>
        {shape?.first ? <Words soft size={13} style={{ marginTop: 3 }}>{t.todaySub(t.lane[mode], clock(new Date(shape.first.at).toISOString(), lang))}</Words> : null}
      </Arrive>

      {row && raw ? (
        <>
          <Arrive order={1}><Chart id={id} /></Arrive>
          <Arrive order={2} style={{ marginTop: 26, borderTopWidth: 0.7, borderTopColor: color.line }}>
            <Fact label={t.factWait} value={row.min !== null ? waitWords(row.min, lang) : stateWord(row.state)} status={row.min !== null ? (statusFor(row.min) as Status) : undefined} />
            {moved !== null ? <Fact label={t.factTrend} value={t.trendShort(moved)} /> : null}
            {usualNow !== null && usualNow !== undefined ? <Fact label={t.factUsual} value={waitWords(usualNow, lang)} /> : null}
            {eases ? <Fact label={t.factEases} value={t.easesAt(hourLabel(eases.h), waitWords(eases.v, lang))} /> : null}
            {origin && row.min !== null && row.drive ? <Fact label={t.hintSetShort} value={dur(row.drive, lang)} /> : null}
            {row.lanesOpen !== null && row.lanesOpen !== undefined ? <Fact label={t.factLanes} value={String(row.lanesOpen)} /> : null}
            {toll !== null ? <Fact label={t.factToll} value={toll ? t.tollPesos(toll) : t.tollFree} /> : null}
            {raw.hours ? <Fact label={t.factHours} value={hoursText(raw.hours, lang)} /> : null}
            {notice ? (spanish ? <Notice title={T.es.noticeEs}>{[spanish, `${T.es.noticeAuto} ${notice}`]}</Notice> : <Notice title={t.factNotice}>{[notice]}</Notice>) : null}
          </Arrive>
          {CAMERAS.includes(id) ? (
            <Tap accessibilityRole="link" onPress={() => Linking.openURL(CAMERA_PAGE).catch(() => {})} style={{ marginTop: 12 }}>
              <Words soft size={15} style={{ textDecorationLine: 'underline' }}>{t.cams}</Words>
            </Tap>
          ) : null}
          <Words accessibilityRole="header" soft size={15} weight={500} style={{ marginTop: 40 }}>{t.otherLanes}</Words>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 14, rowGap: 14 }}>
            {(MODES as Mode[]).filter((m) => m !== mode).map((m) => {
              const lane = laneFor(raw, m) as Lane;
              const value = lane.state === 'open' ? waitWords(lane.min!, lang) : stateWord(lane.state);
              return (
                <View key={m} accessible accessibilityLabel={`${t.mode[m]}: ${value}`} style={{ width: `${100 / Math.min(columns, 3)}%`, paddingRight: 10 }}>
                  <Words soft size={12}>{t.mode[m]}</Words>
                  <Words weight={500} tight={-0.02}>{value}</Words>
                </View>
              );
            })}
          </View>
          {fresh ? <Words soft={!fresh.old} weight={fresh.old ? 600 : 400} size={13} style={{ marginTop: 40 }}>{fresh.text}</Words> : null}
        </>
      ) : <Words soft style={{ marginTop: 24 }}>{kind === 'failed' ? t.failLead : t.looking}</Words>}
    </ScrollView>
  );
}
