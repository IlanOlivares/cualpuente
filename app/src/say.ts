// The answer as one spoken sentence, for the screen and the widgets.
import { BRIDGES, T, ageText, clock, spoken, type Lang, type Verdict } from './shared';

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function sayAnswer(lang: Lang, name: string, min: number, drive: number, extra: string[] = [], isMine = false) {
  const t = T[lang];
  const said = drive ? spoken(drive, lang) : '';
  return [isMine ? t.sayMine(name) : t.sayAnswer(name), min <= 2 ? t.sayNoLine(said) : sentence(t.sayWait(spoken(min, lang), said)), ...extra].filter(Boolean).join(' ');
}

// Beside the bridge someone keeps: a much faster one, or why theirs is not shown.
export function besideMine(answer: NonNullable<Verdict>, lang: Lang): { id: string; text: string } | null {
  const { faster, saves, shut } = answer, other = faster || shut;
  if (!other) return null;
  const name = BRIDGES.find((b) => b.id === other.id)!.name[lang];
  return { id: other.id, text: faster ? T[lang].mineFaster(name, saves) : T[lang].mineShut(name, other.state) };
}

// When a reading was seen, and a warning if it is old.
export const sayRead = (lang: Lang, seen: string, ageMin: number, old: boolean): string => (
  old ? T[lang].old(clock(seen, lang), ageText(ageMin, lang)) : T[lang].sayFresh(clock(seen, lang)));
