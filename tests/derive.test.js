import { chartMax, chartShape, easesAt, hourChange, seenAt, smooth, usual } from '../assets/derive.js';
import { SKIES, skyAt } from '../assets/sky.js';

const at = (h, m = 0) => new Date(Date.UTC(2026, 11, 28, 7 + h, m)).toISOString(); // a Monday in El Paso
const reading = (h, car, m = 20) => ({ t: at(h, m), at: at(h), b: { pdn: { car, walk: null, walkReady: car } } });

test.each([[0, 30], [30, 30], [31, 60], [60, 60], [61, 120], [130, 180], [181, 240], [250, 360]])('a peak of %s min gets a scale to %s', (peak, max) => {
  expect(chartMax(peak)).toBe(max);
});

test('the smoothed line never passes the readings around it', () => {
  const pts = [[0, 100], [20, 100], [40, 10], [60, 90], [80, 85], [100, 20], [140, 20]];
  const n = smooth(pts).match(/-?[\d.]+/g).map(Number);
  let from = [n[0], n[1]];
  for (let i = 2; i < n.length; i += 6) {
    const [, y1, , y2, x, y] = n.slice(i, i + 6);
    for (let t = 0; t <= 1; t += 0.05) {
      const v = (1 - t) ** 3 * from[1] + 3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t * t * y2 + t ** 3 * y;
      expect(v).toBeGreaterThanOrEqual(Math.min(from[1], y) - 0.11);
      expect(v).toBeLessThanOrEqual(Math.max(from[1], y) + 0.11);
    }
    from = [x, y];
  }
});

test('the chart needs three readings today, or a usual day', () => {
  const two = [reading(8, 10), reading(9, 40)];
  expect(chartShape(two, 'pdn', 'car', null)).toBeNull();
  const shape = chartShape([...two, reading(10, 55)], 'pdn', 'car', null);
  expect(shape.guides.map((g) => g.v)).toEqual([60, 30]);
  expect([shape.first.x, shape.last.x, shape.last.v]).toEqual([0, 342, 55]);
  const norm = { kind: 'wk', list: Array(24).fill(20), hour: 9 };
  const day = chartShape(two, 'pdn', 'car', norm);
  expect(day.usual).toMatch(/^M/);
  expect(day.last.x).toBeCloseTo(((9 + 20 / 60) / 24) * 342);
});

test('the change is against the reading closest to an hour before', () => {
  const recent = [reading(7, 5), reading(8, 10), reading(9, 40)];
  expect(hourChange(recent, 'pdn', 'car', at(9), 40)).toBe(30);
  expect(hourChange(recent, 'pdn', 'walk', at(9), 40)).toBe(30); // falls back to the ready walkway
  expect(hourChange([reading(5, 5)], 'pdn', 'car', at(9), 40)).toBeNull();
});

test('a reading is dated by when it was first seen, if that fits', () => {
  expect(seenAt([reading(9, 40, 20)], at(9))).toBe(at(9, 20));
  expect(seenAt([reading(9, 40, 20)], at(7))).toBe(at(7));
  expect(seenAt([], at(9))).toBe(at(9));
});

test('the usual day waits for three such days, then says when it eases', () => {
  const list = Array.from({ length: 24 }, (_, h) => (h === 20 ? 10 : 50));
  const typical = (wk) => ({ days: { wk }, kinds: { wk: { pdn: { car: list } } } });
  const now = Date.parse(at(9, 30));
  expect(usual(typical(2), 'pdn', 'car', now)).toBeNull();
  const norm = usual(typical(3), 'pdn', 'car', now);
  expect(norm).toEqual({ kind: 'wk', list, hour: 9 });
  expect(easesAt(norm, 50)).toEqual({ h: 20, v: 10 });
  expect(easesAt(norm, 20)).toBeNull();
});

test('the sky is night at 1 am and day at noon in El Paso', () => {
  const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ')})`;
  expect(skyAt(new Date(at(1))).sky).toEqual(SKIES.night.sky.map(rgb));
  expect(skyAt(new Date(at(12))).sky).toEqual(SKIES.day.sky.map(rgb));
  expect(skyAt(new Date(at(1))).stars).toBeCloseTo(0.8);
  expect(skyAt(new Date(at(12))).stars).toBe(0);
});
