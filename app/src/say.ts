// The answer as one spoken sentence, for the screen and the widgets.
import { T, ageText, clock, spoken, type Lang } from './shared';

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function sayAnswer(lang: Lang, name: string, min: number, drive: number, extra: string[] = []) {
  const t = T[lang];
  const said = drive ? spoken(drive, lang) : '';
  return [t.sayAnswer(name), min <= 2 ? t.sayNoLine(said) : sentence(t.sayWait(spoken(min, lang), said)), ...extra].filter(Boolean).join(' ');
}

// When a reading was seen, and a warning if it is old.
export const sayRead = (lang: Lang, seen: string, ageMin: number, old: boolean): string => (
  old ? T[lang].old(clock(seen, lang), ageText(ageMin, lang)) : T[lang].sayFresh(clock(seen, lang)));
