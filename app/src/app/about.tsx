import { Linking, View } from 'react-native';
import { Option } from '../components/Ask';
import { Fold } from '../components/Fold';
import { Link } from '../components/Link';
import { Arrive } from '../components/Motion';
import { Page } from '../components/Page';
import { Words } from '../components/Words';
import { useStore } from '../data/store';
import type { Lang } from '../shared';
import { color } from '../theme';

const MAIL = 'hello@cualpuente.com';
const CBP = 'https://bwt.cbp.gov/';
// Published with the store listings; both stores ask for them.
const PAGES = {
  es: { privacy: 'https://cualpuente.com/privacidad/', terms: 'https://cualpuente.com/terminos/' },
  en: { privacy: 'https://cualpuente.com/en/privacy/', terms: 'https://cualpuente.com/en/terms/' },
};
const LANGUAGES: [Lang, string][] = [['es', 'Español'], ['en', 'English']];

export default function About() {
  const { t, lang, change } = useStore();
  const go = (url: string) => () => { Linking.openURL(url).catch(() => {}); };
  const title = (text: string) => <Words accessibilityRole="header" soft size={15} weight={500} style={{ marginTop: 40, marginBottom: 14 }}>{text}</Words>;
  return (
    <Page>
      <Arrive style={{ marginTop: 16 }}>
        <Words accessibilityRole="header" size={34} weight={600} tight={-0.045} lead={1.1}>{t.about}</Words>
        <Words soft size={15} style={{ marginTop: 16 }}>{t.source}</Words>
        <Link web text={t.sourceLink} onPress={go(CBP)} />
      </Arrive>
      <Arrive order={1} style={{ marginTop: 24, borderTopWidth: 0.7, borderTopColor: color.line }}>
        {t.questions.map(([q, a]) => <Fold key={q} title={q}>{[a]}</Fold>)}
      </Arrive>
      <Arrive order={2}>
        {title(t.langLabel)}
        {LANGUAGES.map(([id, name], i) => <Option key={id} title={name} stays chosen={lang === id} last={i === 1} onPress={() => change({ lang: id })} />)}
      </Arrive>
      <Arrive order={3} style={{ marginTop: 40, gap: 12 }}>
        <Words soft size={15}>{t.privacy}</Words>
        <Words soft size={15}>{t.privacyAlerts}</Words>
      </Arrive>
      <Arrive order={4} style={{ marginTop: 12 }}>
        <Link web text={t.privacyPolicy} onPress={go(PAGES[lang].privacy)} />
        <Link web text={t.terms} onPress={go(PAGES[lang].terms)} style={{ marginTop: 0 }} />
        <Link web text={t.feedback} onPress={go(`mailto:${MAIL}?subject=${encodeURIComponent(t.feedbackSubject)}`)} style={{ marginTop: 0 }} />
        <View><Words soft size={13} selectable>{MAIL}</Words></View>
      </Arrive>
    </Page>
  );
}
