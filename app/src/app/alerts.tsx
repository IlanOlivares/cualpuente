import { useState } from 'react';
import { View } from 'react-native';
import { nameOf } from '../components/Answer';
import { Arrive } from '../components/Motion';
import { Page } from '../components/Page';
import { Pill } from '../components/Pill';
import { Words, useVoice } from '../components/Words';
import { useAlert } from '../data/alerts';
import { useStore } from '../data/store';
import { clock, dur } from '../shared';
import { color, hairline } from '../theme';

export default function Alerts() {
  const { t, lang } = useStore();
  const { alert, remove } = useAlert();
  const voice = useVoice();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const take = async () => { setBusy(true); setFailed(!(await remove())); setBusy(false); };

  return (
    <Page>
      <Arrive style={{ marginTop: 16 }}>
        <Words accessibilityRole="header" size={34} weight={600} tight={-0.045} lead={1.1}>{t.alerts}</Words>
      </Arrive>
      {alert ? (
        <Arrive order={1} style={{ marginTop: 28 }}>
          <View accessible accessibilityLanguage={voice} style={[hairline, { borderTopWidth: 0.7, borderTopColor: color.line, paddingVertical: 18, gap: 3 }]}>
            <Words size={22} weight={500} tight={-0.03} lead={1.25}>{nameOf(alert.bridge, lang)}</Words>
            <Words>{t.alertBelow(dur(alert.below, lang))}</Words>
            <Words soft size={14}>{`${t.mode[alert.mode]}. ${t.alertUntil(clock(alert.expires, lang))}.`}</Words>
          </View>
          <Words soft size={15} style={{ marginTop: 20, marginBottom: 24 }}>{alert.already ? t.alertAlready : t.alertWhen}</Words>
          <Pill text={t.alertRemove} onPress={take} disabled={busy} />
          {failed ? <Words accessibilityLiveRegion="polite" size={15} weight={600} style={{ marginTop: 16 }}>{t.alertRemoveFail}</Words> : null}
        </Arrive>
      ) : <Arrive order={1}><Words accessibilityLiveRegion="polite" soft style={{ marginTop: 20 }}>{t.alertsNone}</Words></Arrive>}
    </Page>
  );
}
