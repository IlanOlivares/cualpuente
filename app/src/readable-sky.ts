// The site's sky, deepened only where white text would fall under 4.5:1 on it.
// Lights drift over the gradient, so each colour is checked with the light that
// can reach it at full strength. The app only: the site keeps its own sky.
import { skyAt } from './shared';
import { SOFT } from './theme';

type RGB = [number, number, number];
const numbers = (c: string) => (c.match(/[\d.]+/g) || []).map(Number);

export function luminance(c: RGB) {
  const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const over = (top: number[], a: number, under: number[]) => under.map((v, i) => v * (1 - a) + top[i] * a) as RGB;
// Contrast of the app's secondary text, the weakest it sets, on a colour.
export const softContrast = (c: RGB) => (luminance(over([255, 255, 255], SOFT, c)) + 0.05) / (luminance(c) + 0.05);

const TARGET = 4.6;

export type Sky = { sky: string[]; ground: string; glow: { rgb: string; a: number }; bloom: { rgb: string; a: number }; stars: number };

export function readableSky(date: Date, forced?: [number, boolean]): Sky {
  const s = skyAt(date, forced);
  const glow = numbers(s.glow), bloom = numbers(s.bloom);
  // The blooms reach the upper sky; the glow sits on the horizon.
  const lights = [bloom, bloom, bloom, glow, glow, glow];
  const base = [...s.sky, s.ground].map((c) => numbers(c));
  const css = (c: number[], k: number) => `rgb(${c.slice(0, 3).map((v) => Math.round(v * k)).join(', ')})`;

  // Soften a light until the darkest version of its colours could carry text.
  const strength = (light: number[], share: number) => light[3] * share;
  const keep = [0.6, 0.55]; // share of bloom and glow kept, by eye
  const alpha = { bloom: strength(bloom, keep[0]), glow: strength(glow, keep[1]) };
  const deep = base.map((c, i) => {
    const light = lights[i], a = light === bloom ? alpha.bloom : alpha.glow;
    let k = 1;
    while (k > 0.2 && softContrast(over(light, a, c.map((v) => v * k))) < TARGET) k -= 0.02;
    return css(c, k);
  });
  return {
    sky: deep.slice(0, 5), ground: deep[5], stars: s.stars,
    glow: { rgb: css(glow, 1), a: alpha.glow }, bloom: { rgb: css(bloom, 1), a: alpha.bloom },
  };
}
