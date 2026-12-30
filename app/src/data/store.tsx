import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { Voice } from '../components/Words';
import { nearestArea } from '../widgets/answers';
import { showOnWidgets } from '../widgets/show';
import { MODES, ORIGINS, OLD_AFTER_MIN, T, ageText, clock, hasGaps, hold, hourChange, onlyRealLanes, rank, seenAt, usual, verdict, type Lang, type Mode, type Reading, type Row, type Verdict } from '../shared';
import { getNotices, getNow, getTypical, minutesNow, type Drive, type Notices, type Recent, type Typical } from './api';
import { locate, mayLocate, type Place } from './location';
import { firstPrefs, langOf, type Prefs } from './prefs';
import { read, write } from './storage';

type Kind = 'live' | 'cached' | 'failed' | null;

const REFRESH_MS = 5 * 60000;
const RETRY_MS = 60000; // the offline screen promises another try in a minute
const GAPS_MS = 2500;
const EXTRAS_MS = 30 * 60000; // the usual day and the notices change slowly
const PATIENCE_MS = 3000; // how long to look for a new reading before showing the saved one

function useStoreValue() {
  const [prefs, setPrefs] = useState(firstPrefs);
  const [reading, setData] = useState<Reading | null>(null);
  const [kind, setKind] = useState<Kind>(null);
  const [recent, setRecent] = useState<Recent>([]);
  const [typical, setTypical] = useState<Typical | null>(null);
  const [drive, setDrive] = useState<Drive | null>(null);
  const [notices, setNotices] = useState<Notices>({});
  const [geo, setGeo] = useState<Place | null>(null);
  const [now, setNow] = useState(Date.now);
  const lastLoad = useRef(0);
  const lastExtras = useRef(0);
  const showing = useRef(false); // some reading is on screen, new or saved
  const wanted = useRef(prefs.origin);
  wanted.current = prefs.origin;

  const change = useCallback((next: Partial<Prefs>) => setPrefs((p) => {
    const all = { ...p, ...next };
    write('prefs', all);
    return all;
  }), []);

  const refresh = useCallback(async () => {
    lastLoad.current = Date.now();
    // Extras arrive whenever they do; none of them holds up the answer.
    if (Date.now() - lastExtras.current > EXTRAS_MS) {
      Promise.all([getTypical(), getNotices()]).then(([usualDay, translated]) => {
        if (usualDay) setTypical(usualDay);
        if (translated) setNotices(translated);
        if (usualDay && translated) lastExtras.current = Date.now();
      });
    }

    const showSaved = () => {
      if (showing.current) return;
      const last = read<Reading>('last');
      if (!last?.bridges) return;
      showing.current = true;
      setData(onlyRealLanes(last) as Reading); setKind('cached');
    };
    const patience = setTimeout(showSaved, PATIENCE_MS);
    try {
      const { reading: latest, rest } = await getNow();
      const history = rest.then((d) => {
        if (!d) return;
        if (d.recent.length) setRecent(d.recent);
        if (d.drive) setDrive(d.drive);
      });
      // CBP left gaps that the history may fill: give it a moment, counted from the start.
      const left = GAPS_MS - (Date.now() - lastLoad.current);
      if (hasGaps(latest) && left > 0) await Promise.race([history, new Promise((r) => setTimeout(r, left))]);
      showing.current = true;
      setData(latest); setKind('live'); write('last', latest);
    } catch {
      showSaved();
      if (!showing.current) setKind('failed');
    } finally { clearTimeout(patience); setNow(Date.now()); }
  }, []);

  // A saved "my location" needs a fresh position at each start and each return,
  // but never a surprise prompt. Only a withdrawn permission undoes the choice:
  // when the phone is just slow to answer, the last known area stands in.
  const findMe = useCallback(async () => {
    if (wanted.current !== 'geo') return;
    const place = await locate(false);
    if (place) setGeo(place);
    else if (!(await mayLocate().catch(() => true)) && wanted.current === 'geo') change({ origin: null });
  }, [change]);

  useEffect(() => {
    refresh(); findMe();
    const often = setInterval(() => { if (AppState.currentState === 'active') setNow(Date.now()); }, 30000);
    const five = setInterval(() => { if (AppState.currentState === 'active') refresh(); }, REFRESH_MS);
    const back = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      setNow(Date.now());
      if (Date.now() - lastLoad.current > 60000) { refresh(); findMe(); }
    });
    return () => { clearInterval(often); clearInterval(five); back.remove(); };
  }, [refresh, findMe]);

  useEffect(() => {
    if (kind !== 'failed' && kind !== 'cached') return;
    const again = setInterval(() => { if (AppState.currentState === 'active') refresh(); }, RETRY_MS);
    return () => clearInterval(again);
  }, [kind, refresh]);

  const data = useMemo(() => (kind === 'live' ? hold(reading, recent as any, now) as Reading | null : reading), [reading, recent, kind, now]);
  const lang = langOf(prefs);
  const mine = prefs.origin === 'geo' ? geo : null;
  const named = mine ? null : ORIGINS.find((o) => o.id === (prefs.origin === 'geo' ? prefs.near : prefs.origin)) || null;
  const origin = mine || named;
  useEffect(() => { if (geo && nearestArea(geo) !== prefs.near) change({ near: nearestArea(geo) }); }, [geo, prefs.near, change]);

  // The widgets show what the app knows, as soon as it knows it.
  useEffect(() => {
    if (!reading || kind !== 'live') return;
    const soon = setTimeout(() => showOnWidgets({ reading, recent, drive }, prefs), 400);
    return () => clearTimeout(soon);
  }, [reading, kind, recent, drive, prefs]);

  // Everything the screens read, for one lane: normally the person's own.
  const viewAs = useCallback((mode: Mode) => {
    const t = T[lang];
    const measured = minutesNow(drive, now);
    const ranked = (data ? rank(data, mode, origin as any, measured as any) : []) as Row[];
    const live = kind === 'live';
    return {
      prefs, change, setGeo, refresh, data, kind, recent, notices, lang, t, mode, origin, ranked, now,
      answer: (data ? verdict(ranked, prefs.bridge) : null) as Verdict,
      originName: mine ? t.fromGeo : named ? t.from(named.name[lang]) : t.fromAny,
      // The trend, the sighting time and the usual day only make sense beside a live reading.
      changeOf: (row: Row): number | null => (live && !row.held ? hourChange(recent as any, row.id, mode, row.at, row.min) : null),
      usualOf: (id: string) => (live ? usual(typical as any, id, mode, now) : null),
      // When the reading is from, and whether to warn about it. A saved reading always shows its age.
      freshness: ({ at, held }: Row) => {
        if (!at) return null;
        const seen: string = live && !held ? seenAt(recent as any, at) : at;
        const age = (now - Date.parse(seen)) / 60000;
        const old = !live || held || age > OLD_AFTER_MIN;
        return { old, text: old ? t.old(clock(seen, lang), ageText(age, lang)) : t.fresh(clock(seen, lang)), time: clock(seen, lang) };
      },
    };
  }, [prefs, change, refresh, data, kind, recent, typical, drive, notices, mine, now, lang, origin, named]);
  return useMemo(() => ({ ...viewAs(prefs.mode), viewAs }), [viewAs, prefs.mode]);
}

const Store = createContext<ReturnType<typeof useStoreValue> | null>(null);
export function StoreProvider({ children }: { children: ReactNode }) {
  const store = useStoreValue();
  return <Store.Provider value={store}><Voice.Provider value={store.lang === 'en' ? 'en-US' : 'es-MX'}>{children}</Voice.Provider></Store.Provider>;
}
// The same screens for another lane, as when a widget set to that lane is tapped.
export function LaneView({ mode, children }: { mode?: string; children: ReactNode }) {
  const store = useStore();
  const { viewAs } = store;
  const value = useMemo(() => (MODES.includes(mode as Mode) ? { ...viewAs(mode as Mode), viewAs } : store), [mode, store, viewAs]);
  return <Store.Provider value={value}>{children}</Store.Provider>;
}
export function useStore() {
  const store = useContext(Store);
  if (!store) throw new Error('useStore needs a StoreProvider');
  return store;
}
