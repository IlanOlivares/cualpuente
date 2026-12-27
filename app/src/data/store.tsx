import { getLocales } from 'expo-localization';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { MODES, ORIGINS, OLD_AFTER_MIN, T, ageText, clock, hourChange, rank, seenAt, usual, verdict, type Lang, type Mode, type Reading, type Row, type Verdict } from '../shared';
import { getDrive, getNotices, getReading, getRecent, getTypical, type Drive, type Notices, type Recent, type Typical } from './api';
import { locate, type Place } from './location';
import { read, write } from './storage';

type Prefs = { mode: Mode; origin: string | null; asked: boolean; lang?: Lang };
type Kind = 'live' | 'cached' | 'failed' | null;

const REFRESH_MS = 5 * 60000;
const RETRY_MS = 60000; // the offline screen promises another try in a minute
const DRIVE_FRESH_MS = 45 * 60000;
const PATIENCE_MS = 3000; // how long to look for a new reading before showing the saved one

function firstPrefs(): Prefs {
  const saved = read<Partial<Prefs>>('prefs') || {};
  const known = saved.origin === 'geo' || ORIGINS.some((o) => o.id === saved.origin);
  return {
    mode: MODES.includes(saved.mode as Mode) ? (saved.mode as Mode) : 'car',
    origin: known ? saved.origin! : null, asked: Boolean(saved.asked), lang: saved.lang,
  };
}

function useStoreValue() {
  const [prefs, setPrefs] = useState(firstPrefs);
  const [data, setData] = useState<Reading | null>(null);
  const [kind, setKind] = useState<Kind>(null);
  const [recent, setRecent] = useState<Recent>([]);
  const [typical, setTypical] = useState<Typical | null>(null);
  const [drive, setDrive] = useState<Drive | null>(null);
  const [notices, setNotices] = useState<Notices>({});
  const [geo, setGeo] = useState<Place | null>(null);
  const [now, setNow] = useState(Date.now);
  const lastLoad = useRef(0);

  const change = useCallback((next: Partial<Prefs>) => setPrefs((p) => {
    const all = { ...p, ...next };
    write('prefs', all);
    return all;
  }), []);

  const refresh = useCallback(async () => {
    lastLoad.current = Date.now();
    // Extras arrive whenever they do; none of them holds up the answer.
    getRecent().then((d) => d && setRecent(d));
    getTypical().then((d) => d && setTypical(d));
    getDrive().then((d) => d && setDrive(d));
    getNotices().then((d) => d && setNotices(d));

    const useSaved = () => {
      const last = read<Reading>('last');
      setKind((k) => {
        if (k === 'live' || k === 'cached') return k;
        if (last && last.bridges) { setData(last); return 'cached'; }
        return k;
      });
      return Boolean(last && last.bridges);
    };
    const patience = setTimeout(useSaved, PATIENCE_MS);
    try {
      const latest = await getReading();
      setData(latest); setKind('live'); write('last', latest);
    } catch {
      if (!useSaved()) setKind((k) => k || 'failed');
    } finally { clearTimeout(patience); setNow(Date.now()); }
  }, []);

  useEffect(() => {
    refresh();
    const often = setInterval(() => { if (AppState.currentState === 'active') setNow(Date.now()); }, 30000);
    const five = setInterval(() => { if (AppState.currentState === 'active') refresh(); }, REFRESH_MS);
    const back = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      setNow(Date.now());
      if (Date.now() - lastLoad.current > 60000) refresh();
    });
    return () => { clearInterval(often); clearInterval(five); back.remove(); };
  }, [refresh]);

  useEffect(() => {
    if (kind !== 'failed' && kind !== 'cached') return;
    const again = setInterval(() => { if (AppState.currentState === 'active') refresh(); }, RETRY_MS);
    return () => clearInterval(again);
  }, [kind, refresh]);

  // A saved "my location" needs a fresh position each time, but never a surprise prompt.
  useEffect(() => {
    if (prefs.origin !== 'geo' || geo) return;
    locate(false).then((place) => (place ? setGeo(place) : change({ origin: null })));
  }, [prefs.origin, geo, change]);

  const lang: Lang = prefs.lang || (getLocales()[0]?.languageCode === 'en' ? 'en' : 'es');
  const named = ORIGINS.find((o) => o.id === prefs.origin) || null;
  const origin = prefs.origin === 'geo' ? geo : named;
  const { mode } = prefs;

  return useMemo(() => {
    const t = T[lang];
    const measured = drive && now - Date.parse(drive.at) < DRIVE_FRESH_MS ? drive.minutes : null;
    const ranked = (data ? rank(data, mode, origin as any, measured as any) : []) as Row[];
    const live = kind === 'live';
    return {
      prefs, change, setGeo, refresh, data, kind, recent, notices, lang, t, mode, origin, ranked, now,
      answer: (data ? verdict(ranked) : null) as Verdict,
      originName: prefs.origin === 'geo' && geo ? t.fromGeo : named ? t.from(named.name[lang]) : t.fromAny,
      // The trend, the sighting time and the usual day only make sense beside a live reading.
      changeOf: (row: Row): number | null => (live ? hourChange(recent as any, row.id, mode, row.at, row.min) : null),
      usualOf: (id: string) => (live ? usual(typical as any, id, mode, now) : null),
      // When the reading is from, and whether to warn about it. A saved reading always shows its age.
      freshness: (at: string | null) => {
        if (!at) return null;
        const seen: string = live ? seenAt(recent as any, at) : at;
        const age = (now - Date.parse(seen)) / 60000;
        const old = !live || age > OLD_AFTER_MIN;
        return { old, text: old ? t.old(clock(seen, lang), ageText(age, lang)) : t.fresh(clock(seen, lang)), time: clock(seen, lang) };
      },
    };
  }, [prefs, change, refresh, data, kind, recent, typical, drive, notices, geo, now, lang, mode, origin, named]);
}

const Store = createContext<ReturnType<typeof useStoreValue> | null>(null);
export function StoreProvider({ children }: { children: ReactNode }) {
  return <Store.Provider value={useStoreValue()}>{children}</Store.Provider>;
}
export function useStore() {
  const store = useContext(Store);
  if (!store) throw new Error('useStore needs a StoreProvider');
  return store;
}
