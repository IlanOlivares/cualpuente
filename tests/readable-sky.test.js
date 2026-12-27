import { luminance, readableSky, softContrast } from '../app/src/readable-sky';

const rgb = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number);
const lit = (c, light) => rgb(c).map((v, i) => v * (1 - light.a) + rgb(light.rgb)[i] * light.a);

// Every sun height, rising and setting: text must read on every colour of the
// app's sky, with and without the light that drifts over it.
test("the app's secondary text holds 4.5:1 on every sky", () => {
  let worst = Infinity;
  for (const rising of [true, false]) {
    for (let height = -20; height <= 80; height += 0.5) {
      const s = readableSky(new Date(0), [height, rising]);
      [...s.sky, s.ground].forEach((c, i) => {
        worst = Math.min(worst, softContrast(rgb(c)), softContrast(lit(c, i < 3 ? s.bloom : s.glow)));
      });
    }
  }
  expect(worst).toBeGreaterThanOrEqual(4.5);
});

test('day stays brighter than night', () => {
  const mid = (h) => luminance(rgb(readableSky(new Date(0), [h, true]).sky[2]));
  expect(mid(40)).toBeGreaterThan(mid(-20) * 3);
});
