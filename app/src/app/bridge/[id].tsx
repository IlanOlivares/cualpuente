import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { Linking, View, useWindowDimensions } from 'react-native';
import { nameOf } from '../../components/Answer';
import { Chart } from '../../components/Chart';
import { Dot } from '../../components/Dot';
import { Fold } from '../../components/Fold';
import { Link } from '../../components/Link';
import { Arrive } from '../../components/Motion';
import { Page } from '../../components/Page';
import { Pill } from '../../components/Pill';
import { Words, useVoice } from '../../components/Words';
import { useAlert } from '../../data/alerts';
import { WORKER } from '../../data/api';
import { LaneView, useStore } from '../../data/store';
import { tick } from '../../haptics';
import { BRIDGES, CAMERAS, MODES, T, chartShape, clock, dur, easesAt, hourLabel, hoursText, laneFor, statusFor, tollFor, waitWords, type Lane, type Mode, type Status } from '../../shared';
import { color, hairline } from '../../theme';

function Fact({ label, value, status }: { label: string; value: string; status?: Status }) {
  return (
    <View accessible accessibilityLanguage={useVoice()} accessibilityLabel={`${label}: ${value}`} style={[hairline, { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 16, paddingVertical: 13 }]}>
      <Words soft>{label}</Words>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flexShrink: 1 }}>
        {status ? <Dot status={status} size={10} /> : null}
        <Words weight={500} style={{ flexShrink: 1 }}>{value}</Words>
      </View>
    </View>
  );
}

// A widget's link names its lane; from inside the app the person's own lane applies.
export default function Bridge() {
  const { id, lane } = useLocalSearchParams<{ id: string; lane?: string }>();
  return <LaneView mode={lane}><Detail id={id} /></LaneView>;
}

function Detail({ id }: { id: string }) {
  const { t, lang, data, kind, prefs, change, ranked, mode, origin, recent, notices, changeOf, usualOf, freshness } = useStore();
  const router = useRouter();
  const { alert } = useAlert();
  const voice = useVoice();
  const { fontScale } = useWindowDimensions();
  if (!BRIDGES.some((b) => b.id === id)) return <Redirect href="/" />;

  const row = ranked.find((r) => r.id === id);
  const raw = data?.bridges[id];
  const norm = usualOf(id) as any;
  const shape = chartShape(recent as any, id, mode, norm) as any;
  const moved = row ? changeOf(row) : null;
  const usualNow = norm ? norm.list[norm.hour] : null;
  const eases = row ? (easesAt(norm, row.min as any) as { h: number; v: number } | null) : null;
  const toll = tollFor(id, mode);
  const fresh = row ? freshness(row) : null;
  const notice = raw?.notice || '';
  const spanish = lang === 'es' && notices[id]?.en === notice ? notices[id].es : '';
  const stateWord = (s: string) => t.state[s as 'closed'] || t.state.pending;
  const mine = alert?.bridge === id && alert.mode === mode ? alert : null;
  const columns = fontScale > 1.9 ? 1 : fontScale > 1.15 ? 2 : 4;

  return (
    <Page>
      <Arrive style={{ marginTop: 16 }}>
        <Words accessibilityRole="header" size={28} weight={600} tight={-0.04} lead={1.2}>{t.today(nameOf(id, lang))}</Words>
        {shape?.first ? <Words soft size={13} style={{ marginTop: 3 }}>{t.todaySub(t.lane[mode], clock(new Date(shape.first.at).toISOString(), lang))}</Words> : null}
      </Arrive>

      {row && raw ? (
        <>
          <Arrive order={1}><Chart id={id} /></Arrive>
          <Arrive order={2} style={{ marginTop: 26, borderTopWidth: 0.7, borderTopColor: color.line }}>
            <Fact label={t.factWait} value={row.min !== null ? waitWords(row.min, lang) : stateWord(row.state)} status={row.min !== null ? (statusFor(row.min) as Status) : undefined} />
            {row.held ? <Fact label={t.factHeld} value={clock(row.at!, lang)} /> : null}
            {moved !== null ? <Fact label={t.factTrend} value={t.trendShort(moved)} /> : null}
            {usualNow !== null && usualNow !== undefined ? <Fact label={t.factUsual} value={waitWords(usualNow, lang)} /> : null}
            {eases ? <Fact label={t.factEases} value={t.easesAt(hourLabel(eases.h), waitWords(eases.v, lang))} /> : null}
            {origin && row.min !== null && row.drive ? <Fact label={t.hintSetShort} value={dur(row.drive, lang)} /> : null}
            {row.lanesOpen !== null && row.lanesOpen !== undefined ? <Fact label={t.factLanes} value={String(row.lanesOpen)} /> : null}
            {toll !== null ? <Fact label={t.factToll} value={toll ? t.tollPesos(toll) : t.tollFree} /> : null}
            {raw.hours ? <Fact label={t.factHours} value={hoursText(raw.hours, lang)} /> : null}
            {notice ? (spanish ? <Fold title={T.es.noticeEs}>{[spanish, `${T.es.noticeAuto} ${notice}`]}</Fold> : <Fold title={t.factNotice}>{[notice]}</Fold>) : null}
          </Arrive>
          {row.state !== 'na' ? (
            <View style={{ marginTop: 28 }}>
              {mine ? <Pill text={t.alertMine(dur(mine.below, lang))} onPress={() => router.push('/alerts')} />
                : <Pill main text={t.alertAsk} onPress={() => router.push({ pathname: '/alert/[id]', params: { id, lane: mode } })} />}
            </View>
          ) : null}
          {CAMERAS.includes(id) ? (
            <Link web text={t.cams} onPress={() => Linking.openURL(`${WORKER}/camera/${id}`).catch(() => {})} style={{ marginTop: 12 }} />
          ) : null}
          <Link text={prefs.bridge === id ? t.mineUnset : t.mineSet} onPress={() => { tick(); change({ bridge: prefs.bridge === id ? undefined : id }); }} style={{ marginTop: CAMERAS.includes(id) ? 0 : 12 }} />
          <Words accessibilityRole="header" soft size={15} weight={500} style={{ marginTop: 40 }}>{t.otherLanes}</Words>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 14, rowGap: 14 }}>
            {(MODES as Mode[]).filter((m) => m !== mode).map((m) => {
              const lane = laneFor(raw, m) as Lane;
              const value = lane.state === 'open' ? waitWords(lane.min!, lang) : stateWord(lane.state);
              return (
                <View key={m} accessible accessibilityLanguage={voice} accessibilityLabel={`${t.mode[m]}: ${value}`} style={{ width: `${100 / Math.min(columns, 3)}%`, paddingRight: 10 }}>
                  <Words soft size={12}>{t.mode[m]}</Words>
                  <Words weight={500} tight={-0.02}>{value}</Words>
                </View>
              );
            })}
          </View>
          {fresh ? <Words soft={!fresh.old} weight={fresh.old ? 600 : 400} size={13} style={{ marginTop: 40 }}>{fresh.text}</Words> : null}
        </>
      ) : <Words soft style={{ marginTop: 24 }}>{kind === 'failed' ? t.failLead : t.looking}</Words>}
    </Page>
  );
}
