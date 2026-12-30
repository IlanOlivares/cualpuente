import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert as Ask, AppState, Linking, View } from 'react-native';
import { nameOf } from '../../components/Answer';
import { Option } from '../../components/Ask';
import { Arrive } from '../../components/Motion';
import { Page } from '../../components/Page';
import { Pill } from '../../components/Pill';
import { TimePicker } from '../../components/TimePicker';
import { Words } from '../../components/Words';
import { THRESHOLDS, useAlert } from '../../data/alerts';
import { permission, type Permission } from '../../data/push';
import { done } from '../../haptics';
import { LaneView, useStore } from '../../data/store';
import { BRIDGES, clock, dur, waitWords } from '../../shared';

export default function SetAlert() {
  const { id, lane } = useLocalSearchParams<{ id: string; lane?: string }>();
  return <LaneView mode={lane}><Choose id={id} /></LaneView>;
}

// "Tell me when it drops below": four choices, any other time, and what to expect.
function Choose({ id }: { id: string }) {
  const { t, lang, mode, ranked } = useStore();
  const { alert, set } = useAlert();
  const router = useRouter();
  const [allowed, setAllowed] = useState<Permission | null>(null);
  const [problem, setProblem] = useState<'denied' | 'failed' | null>(null);
  const [busy, setBusy] = useState(false);
  const [other, setOther] = useState<number | null>(null); // the time in the phone's picker, once opened

  // Also on the way back from the phone's settings.
  useEffect(() => {
    const look = () => permission().then((p) => { setAllowed(p); if (p === 'on') setProblem((was) => (was === 'denied' ? null : was)); }).catch(() => {});
    look();
    const back = AppState.addEventListener('change', (s) => { if (s === 'active') look(); });
    return () => back.remove();
  }, []);

  if (!BRIDGES.some((b) => b.id === id)) return <Redirect href="/" />;
  const row = ranked.find((r) => r.id === id);

  const choose = async (below: number, replace?: string) => {
    setBusy(true); setProblem(null);
    const result = await set({ bridge: id, mode, below, lang }, replace);
    setBusy(false);
    if (result.is === 'set') { done(); router.replace('/alerts'); }
    else if (result.is === 'taken') confirm(below, result.alert);
    else setProblem(result.is);
  };
  const confirm = (below: number, old: NonNullable<typeof alert>) => Ask.alert(
    t.alertHave, t.alertReplace(nameOf(old.bridge, lang), dur(old.below, lang)),
    [{ text: t.cancel, style: 'cancel' }, { text: t.alertChange, onPress: () => { choose(below, old.id); } }],
  );
  const same = (below: number) => alert?.bridge === id && alert.mode === mode && alert.below === below;
  const pick = (below: number) => {
    if (same(below)) router.replace('/alerts');
    else if (alert) confirm(below, alert);
    else choose(below);
  };
  const custom = alert?.bridge === id && alert.mode === mode && !THRESHOLDS.includes(alert.below) ? alert.below : null;
  const off = problem === 'denied' || allowed === 'off';

  return (
    <Page>
      <Arrive style={{ marginTop: 16 }}>
        <Words soft size={15}>{`${nameOf(id, lang)}, ${t.mode[mode]}`}</Words>
        <Words accessibilityRole="header" size={34} weight={600} tight={-0.045} lead={1.1} style={{ marginTop: 6 }}>{t.alertTitle}</Words>
        {row && row.min !== null ? <Words soft size={15} style={{ marginTop: 10 }}>{t.alertNow(`${waitWords(row.min, lang)}${row.held ? ` (${clock(row.at!, lang)})` : ''}`)}</Words> : null}
      </Arrive>
      <View style={{ marginTop: 28 }}>
        {THRESHOLDS.map((below, i) => (
          <Arrive key={below} order={i + 1}>
            <Option title={dur(below, lang)} chosen={same(below)} disabled={busy} onPress={() => pick(below)} />
          </Arrive>
        ))}
        <Arrive order={THRESHOLDS.length + 1}>
          <Option title={custom ? `${t.alertOther} (${dur(custom, lang)})` : t.alertOther} chosen={custom !== null} disabled={busy} last stays={other !== null} onPress={() => setOther(other === null ? custom ?? 20 : null)} />
          {other !== null ? (
            <View style={{ marginTop: 16, gap: 16 }}>
              <TimePicker value={other} onChange={setOther} />
              <Pill main text={t.alertSet(dur(other, lang))} disabled={busy} onPress={() => pick(other)} />
            </View>
          ) : null}
        </Arrive>
      </View>
      <View accessibilityLiveRegion="polite" style={{ marginTop: 24, gap: 12 }}>
        {problem === 'failed' ? <Words size={15} weight={600}>{t.alertFail}</Words> : null}
        {off ? (
          <>
            <Words size={15} weight={600}>{t.alertDenied}</Words>
            <Pill text={t.alertSettings} onPress={() => { Linking.openSettings().catch(() => {}); }} />
          </>
        ) : null}
        <Words soft size={15}>{t.alertWhen}</Words>
        <Words soft size={15}>{t.alertOnce}</Words>
        {allowed === 'ask' && !off ? <Words soft size={15}>{t.alertPermission}</Words> : null}
      </View>
    </Page>
  );
}
