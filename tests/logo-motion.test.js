import { readFileSync } from 'node:fs';
import { MOTION_CLIP_X, MOTION_END, dotsAt, openingAt } from '../assets/logo-motion.js';

const at = (d) => ({ x: d.x, y: d.y, r: +d.r.toFixed(6), opacity: d.opacity, lit: d.lit });
const order = (a, b) => a.y - b.y || b.x - a.x;

// The logo, from the two lists in scripts/build-brand.mjs (which writes files
// when it runs, so it is read here, not imported).
const brand = readFileSync(new URL('../scripts/build-brand.mjs', `file://${__filename}`), 'utf8');
const list = (name) => JSON.parse(new RegExp(`${name} = (\\[.*?\\])`).exec(brand)[1]);
const [ROWS, FADE] = [list('ROWS'), list('FADE')];
const logo = ROWS.flatMap((cars, row) => Array.from({ length: cars }, (_, k) => ({
  x: 70 - k * 16, y: 6 + row * 16, r: cars === 1 ? 6.4 : 6, opacity: FADE[k], lit: cars === 1,
}))).sort(order);

test('the logo is five lines of 3, 5, 1, 4 and 2', () => expect(ROWS).toEqual([3, 5, 1, 4, 2]));

test('the last frame is exactly the logo', () => {
  const end = dotsAt(MOTION_END);
  expect(end.filter((d) => d.x <= 70).map(at).sort(order)).toEqual(logo);
  // Every other dot has crossed, wholly past where dots are cut off.
  for (const d of end.filter((x) => x.x > 70)) expect(d.x - d.r).toBeGreaterThanOrEqual(MOTION_CLIP_X);
});

test('an opening starts from the still logo', () => {
  expect(openingAt(0).filter((d) => d.opacity > 0).map(at).sort(order)).toEqual(logo);
});

test('from 0.2 s an opening is the approved animation, and nothing moves before', () => {
  for (let t = 0.2; t <= MOTION_END + 0.001; t += 0.05) {
    expect(openingAt(t).filter((d) => d.opacity > 0)).toEqual(dotsAt(t).filter((d) => d.opacity > 0));
  }
  expect(dotsAt(0.2)).toEqual(dotsAt(0));
});

test('there are always the same dots in the same order', () => {
  const kind = (dots) => dots.map((d) => [d.y, d.lit]);
  for (const t of [0.1, 0.7, 1.5, 5]) expect(kind(openingAt(t))).toEqual(kind(openingAt(0)));
});
