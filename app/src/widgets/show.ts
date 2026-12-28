import { Platform } from 'react-native';
import { minutesNow, type Drive, type Recent } from '../data/api';
import { langOf, type Prefs } from '../data/prefs';
import type { Reading } from '../shared';
import { propsAt, timeline, type Choice } from './answers';
import { BestBridge, TopBridges } from './bridges';

const widgets = [BestBridge, TopBridges];

export function showOnWidgets(known: { reading: Reading; recent: Recent; drive: Drive | null }, prefs: Prefs) {
  try {
    const now = Date.now(), lang = langOf(prefs);
    const choice: Choice = { mode: prefs.mode, area: prefs.origin === 'geo' ? prefs.near || null : prefs.origin, lang, bridge: prefs.bridge };
    const facts = { reading: known.reading, recent: known.recent, minutes: minutesNow(known.drive, now) };
    // Android has no timeline: it shows one moment until the next refresh.
    if (Platform.OS === 'ios') { const day = timeline(facts, choice, now); widgets.forEach((w) => w.updateTimeline(day)); }
    else { const props = propsAt(facts, choice, now); widgets.forEach((w) => w.updateSnapshot(props)); }
  } catch (e) { if (__DEV__) console.warn('widgets', e); } // a widget must never take the app down
}
