// What the widgets show, worked out ahead of time. A widget cannot run the
// site's modules, so the app decides everything here, with the same rank() as
// the main screen, and hands over finished words for every lane and area.
import type { Drive, Recent } from '../data/api';
import { readableSky } from '../readable-sky';
import { besideMine, sayAnswer, sayRead } from '../say';
import {
  BRIDGES, MODES, OLD_AFTER_MIN, ORIGINS, T, clock, dayShort, driveMinutes, dur, hold, rank, seenAt, statusFor, verdict, waitWords,
  type Lang, type Mode, type Reading, type Row, type Status, type Verdict,
} from '../shared';
import { statusColor } from '../theme';

// No value may be null or missing: iOS cannot store one, and would then refuse the
// whole update. A dot with no status is ''.
export type Cell = {
  name: string; lane: string; area: string;
  wait: string; tiny: string; under: string;
  dot: string; old: boolean; read: string; at: string; say: string; url: string;
  rows: { id: string; name: string; time: string; say: string; dot: string; url: string }[];
};
export type WidgetProps = { choice?: { lane: string; area: string }; cells?: Record<string, Cell>; sky?: string[]; open?: string; old?: string };
export type Known = { reading: Reading; recent: Recent; minutes: Drive['minutes'] | null };
export type Choice = { mode: Mode; area: string | null; lang: Lang; bridge?: string };

export const NO_AREA = 'none';
export const AREAS = [NO_AREA, ...ORIGINS.map((o) => o.id)];

const MIN = 60000, HOUR = 60 * MIN;

// The named area closest to a position. The widgets keep only this, never the position.
export function nearestArea(place: { lat: number; lng: number }): string {
  return [...ORIGINS].sort((a, b) => driveMinutes(place, a) - driveMinutes(place, b))[0].id;
}

const nameOf = (id: string, lang: Lang) => BRIDGES.find((b) => b.id === id)!.name[lang];
const dotFor = (min: number | null) => { const s = statusFor(min) as Status; return s === 'none' ? '' : statusColor[s]; };
const link = (id: string, mode: Mode) => `cualpuente://bridge/${id}?lane=${mode}`;
const hex = (rgb: string) => `#${(rgb.match(/\d+/g) || []).slice(0, 3).map((v) => Number(v).toString(16).padStart(2, '0')).join('')}`;

// "1 h 25": the hour already says what the 25 is, and the names need the room.
const short = (time: string, lang: Lang) => (time.includes(` ${T[lang].h} `) ? time.replace(` ${T[lang].min}`, '') : time);

function cellAt(known: Known, mode: Mode, area: string, lang: Lang, now: number, bridge?: string): Cell {
  const t = T[lang];
  const origin = ORIGINS.find((o) => o.id === area) || null;
  const ranked = rank(hold(known.reading, known.recent as any, now), mode, origin as any, known.minutes as any) as Row[];
  const answer = verdict(ranked, bridge) as Verdict;
  const place = origin ? t.from(origin.name[lang]) : '';
  if (!answer) {
    const seen = known.reading.fetched, old = now - Date.parse(seen) > OLD_AFTER_MIN * MIN;
    return {
      name: t.noneName, lane: t.mode[mode], area: place, wait: '', tiny: '–', under: t.noneWait(t.lane[mode]), dot: '', old,
      read: old ? t.widgetOld(clock(seen, lang)) : t.widgetFresh(clock(seen, lang)), at: clock(seen, lang),
      say: `${t.noneName}. ${t.noneWait(t.lane[mode])}`, url: 'cualpuente://', rows: [],
    };
  }
  const { best } = answer;
  const min = best.min!, drive = origin ? best.drive : 0, name = nameOf(best.id, lang);
  const seen: string = (best.held ? best.at : seenAt(known.recent as any, best.at)) || known.reading.fetched;
  const age = (now - Date.parse(seen)) / MIN, old = best.held || age > OLD_AFTER_MIN;
  const when = age > 12 * 60 ? dayShort(seen, lang) : clock(seen, lang); // by then the hour alone could be any day's
  const wait: string = waitWords(min, lang);
  return {
    name, lane: t.mode[mode], area: place, wait, tiny: short(wait, lang),
    under: min <= 2 ? t.lane[mode] : drive ? t.plusDrive(drive) : t.inLine,
    dot: dotFor(min), old, read: old ? t.widgetOld(when) : t.widgetFresh(when), at: when,
    say: sayAnswer(lang, name, min, drive, [besideMine(answer, lang)?.text, sayRead(lang, seen, age, old)].map((s) => (s && !s.endsWith('.') ? `${s}.` : s || '')), answer.isMine), url: link(best.id, mode),
    // One reading time covers the widget, so a held wait never sits beside a current one.
    rows: ranked.filter((r) => r.min !== null && r.id !== best.id && (!r.held || best.held)).slice(0, 2).map((r) => {
      const time: string = dur(origin ? r.total! : r.min!, lang), called = nameOf(r.id, lang);
      return { id: r.id, name: called, time: short(time, lang), say: `${called}. ${time}`, dot: dotFor(r.min), url: link(r.id, mode) };
    }),
  };
}

export function propsAt(known: Known, choice: Choice, now: number): WidgetProps {
  const cells: Record<string, Cell> = {};
  for (const mode of MODES as Mode[]) for (const area of AREAS) cells[`${mode}.${area}`] = cellAt(known, mode, area, choice.lang, now, choice.bridge);
  const sky = readableSky(new Date(now));
  return { choice: { lane: choice.mode, area: choice.area || NO_AREA }, cells, sky: sky.sky.map(hex), old: T[choice.lang].widgetOldShort };
}

// A day of entries: now, the moment each reading turns stale, and every two
// hours for the sky. So a widget nobody refreshes still says its reading is old.
export function timeline(known: Known, choice: Choice, now: number) {
  const moments = new Set([now]);
  for (let h = 2; h <= 24; h += 2) moments.add(now + h * HOUR);
  const stamps = new Set<string>([known.reading.fetched]);
  for (const b of Object.values((hold(known.reading, known.recent as any, now) as Reading).bridges)) for (const l of Object.values(b.lanes)) if (l.at) stamps.add(l.held ? l.at : seenAt(known.recent as any, l.at));
  for (const at of stamps) {
    for (const wait of [OLD_AFTER_MIN, 12 * 60]) { const turns = Date.parse(at) + wait * MIN + 1000; if (turns > now) moments.add(turns); }
  }
  return [...moments].sort((a, b) => a - b).map((ms) => ({ date: new Date(ms), props: propsAt(known, choice, ms) }));
}
