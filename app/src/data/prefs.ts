// What the person chose, remembered on the phone.
import { getLocales } from 'expo-localization';
import { BRIDGES, MODES, ORIGINS, type Lang, type Mode } from '../shared';
import { read } from './storage';

// `bridge` is the one they keep, if any.
// `near` is the named area closest to "my location", for the widgets.
export type Prefs = { mode: Mode; origin: string | null; asked: boolean; lang?: Lang; near?: string; bridge?: string };

export const langOf = (prefs: Prefs): Lang => prefs.lang || (getLocales()[0]?.languageCode === 'en' ? 'en' : 'es');

export function firstPrefs(): Prefs {
  const saved = read<Partial<Prefs>>('prefs') || {};
  const known = saved.origin === 'geo' || ORIGINS.some((o) => o.id === saved.origin);
  return {
    mode: MODES.includes(saved.mode as Mode) ? (saved.mode as Mode) : 'car',
    origin: known ? saved.origin! : null, asked: Boolean(saved.asked), lang: saved.lang, near: saved.near,
    bridge: BRIDGES.some((b) => b.id === saved.bridge) ? saved.bridge : undefined,
  };
}
