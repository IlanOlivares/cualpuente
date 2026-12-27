// Writes the logo files in brand/ and the site's favicon from one definition
// of the mark, so they can never drift apart.
//   node scripts/build-brand.mjs
//
// The mark: five lines of cars waiting at the border, the shortest one lit.
// It is drawn in a 92 x 76 box. Dots are 12 wide on a 16 grid (gaps of 4);
// the line is 8 wide and 8 from the dots.
import { writeFileSync, mkdirSync } from 'node:fs';

const root = new URL('..', import.meta.url);
export const ROWS = [3, 5, 1, 4, 2];           // cars in each line, top to bottom
export const FADE = [1, 0.84, 0.68, 0.54, 0.42]; // each line fades as it trails back
export const NIGHT = '#0c1233';
export const INK = '#0b0d1c';
export const SUN = '#ffc27a';       // the lit dot on dark
export const SUN_DEEP = '#e07a2f';  // the lit dot on white

// kind: 'full' (fading dots), 'flat' (solid dots, for one ink), 'small' (bars, under 28 px)
export function mark(fg, lit, kind = 'full') {
  let s = `<path d="M88 4V72" stroke="${fg}" stroke-width="8" stroke-linecap="round"/>`;
  ROWS.forEach((cars, i) => {
    const y = 6 + i * 16;
    if (kind === 'small') {
      s += cars === 1
        ? `<circle cx="70" cy="${y}" r="6.5" fill="${lit}"/>`
        : `<path d="M${70 - (cars - 1) * 16} ${y}H70" stroke="${fg}" stroke-width="11" stroke-linecap="round"/>`;
      return;
    }
    for (let k = 0; k < cars; k++) {
      const x = 70 - k * 16;
      if (cars === 1) s += `<circle class="lit" cx="${x}" cy="${y}" r="6.4" fill="${lit}"/>`;
      else s += `<circle cx="${x}" cy="${y}" r="6" fill="${fg}"${kind === 'full' && k ? ` fill-opacity="${FADE[k]}"` : ''}/>`;
    }
  });
  return s;
}

const svg = (inner, box = '0 0 92 76', extra = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" fill="none"${extra}>${inner}</svg>\n`;

// The mark centred in a rounded night-blue square, 57% of its height.
function icon(size, kind) {
  const h = size * 0.57, w = h * 92 / 76, scale = h / 76;
  const x = (size - w) / 2 - size * 0.02, y = (size - h) / 2;
  return svg(`<rect width="${size}" height="${size}" rx="${(size * 0.225).toFixed(1)}" fill="${NIGHT}"/>`
    + `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${scale.toFixed(4)})">${mark('#ffffff', SUN, kind)}</g>`, `0 0 ${size} ${size}`);
}

// The app's artwork: a square with the mark a given share of its height. Phones
// round the corners themselves. Android shows only the middle 72 of 108.
function square(size, share, fg, lit, kind, ground) {
  const h = size * share, w = h * 92 / 76, scale = h / 76;
  return svg((ground ? `<rect width="${size}" height="${size}" fill="${ground}"/>` : '')
    + `<g transform="translate(${((size - w) / 2 - size * share * 0.035).toFixed(2)} ${((size - h) / 2).toFixed(2)}) scale(${scale.toFixed(4)})">${mark(fg, lit, kind)}</g>`, `0 0 ${size} ${size}`);
}

mkdirSync(new URL('brand/', root), { recursive: true });
mkdirSync(new URL('app/assets/', root), { recursive: true });
const out = {
  'brand/mark-on-night.svg': svg(mark('#ffffff', SUN)),
  'brand/mark-on-white.svg': svg(mark(INK, SUN_DEEP)),
  'brand/mark-flat-white.svg': svg(mark('#ffffff', '#ffffff', 'flat')),
  'brand/mark-flat-ink.svg': svg(mark(INK, INK, 'flat')),
  'brand/mark-small-on-night.svg': svg(mark('#ffffff', SUN, 'small')),
  'brand/icon.svg': icon(512, 'full'),
  'brand/icon-small.svg': icon(64, 'small'),
  'favicon.svg': icon(64, 'small'),
  // Each has a PNG of the same name beside it, which is what the app uses.
  'app/assets/icon.svg': square(1024, 0.57, '#ffffff', SUN, 'full', NIGHT),
  'app/assets/android-front.svg': square(1024, 0.57 * 72 / 108, '#ffffff', SUN, 'full'),
  'app/assets/android-one-colour.svg': square(1024, 0.57 * 72 / 108, '#ffffff', '#ffffff', 'flat'),
  'app/assets/splash.svg': square(1024, 0.76, '#ffffff', SUN, 'full'),
  'app/assets/notification.svg': square(96, 0.7, '#ffffff', '#ffffff', 'small'),
};
for (const [file, text] of Object.entries(out)) writeFileSync(new URL(file, root), text);
console.log('wrote', Object.keys(out).join(', '));
