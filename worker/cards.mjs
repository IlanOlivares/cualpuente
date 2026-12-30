// Draws the pictures a shared link shows in a chat, 1200 x 630, into
// public/card/: one for each bridge, language and minute, and a plain one. About
// 1,800 files, so they are made when the Worker is deployed ([build] in
// wrangler.toml) and never kept in the repository.
//
//   node cards.mjs          all of them, unless nothing they use has changed
//
// The design is final. Names, waits and colours come from the shared files. It
// draws with fontkit (letters to shapes) and sharp (shapes to JPEG), because the
// machine that deploys has no browser and doesn't have our typeface.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import * as fontkit from 'fontkit';
import sharp from 'sharp';
import { BRIDGES, statusFor } from '../assets/logic.js';
import { CARD_MOST, cardPath } from '../assets/share.js';
import { T, waitWords } from '../assets/strings.js';

const W = 1200, H = 630;
const here = (path) => fileURLToPath(new URL(path, import.meta.url));
const out = here('public');

const css = readFileSync(here('../assets/styles.css'), 'utf8');
const colour = (status) => new RegExp(`--${status}: (#[0-9a-f]{6})`).exec(css)[1];
const LIT = '#ffc27a'; // the logo's own dot, when there is no wait to show

const logo = readFileSync(here('../brand/logo-on-night.svg'), 'utf8');
const [, , LOGO_TOP, LOGO_W, LOGO_H] = /viewBox="(\S+) (\S+) (\S+) (\S+)"/.exec(logo).map(Number);
const logoInner = logo.replace(/^[\s\S]*?<svg[^>]*>|<\/svg>\s*$/g, '');

const inter = fontkit.openSync(here('../assets/fonts/inter-tight.woff2'));
const weights = {};
const weight = (n) => (weights[n] ||= inter.getVariation({ wght: n }));

// A line of text as one shape, placed the way a browser places it: `top` is the
// top of its line box, and `tight` is letter spacing in ems.
function line(text, { size, bold, tight, lead, top, left, centre }) {
  const font = weight(bold), scale = size / font.unitsPerEm;
  const { glyphs, positions } = font.layout(text);
  const width = positions.reduce((sum, p) => sum + p.xAdvance * scale + tight * size, 0);
  let x = centre === undefined ? left : centre - width / 2;
  const base = top + (size * lead - (inter.ascent - inter.descent) * scale) / 2 + inter.ascent * scale;
  const shapes = glyphs.map((g, i) => {
    const at = `translate(${(x + positions[i].xOffset * scale).toFixed(2)} ${base.toFixed(2)}) scale(${scale.toFixed(5)} ${(-scale).toFixed(5)})`;
    x += positions[i].xAdvance * scale + tight * size;
    return `<path transform="${at}" d="${g.path.toSVG()}"/>`;
  });
  return { width, svg: `<g fill="#fff">${shapes.join('')}</g>` };
}

const GROUND = `<defs>
<linearGradient id="n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070b1f"/><stop offset=".34" stop-color="#0c1233"/><stop offset=".66" stop-color="#141b4a"/><stop offset=".88" stop-color="#1d2460"/><stop offset="1" stop-color="#141940"/></linearGradient>
<radialGradient id="g" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${W / 2} ${H * 1.04}) scale(${W * 0.9} ${H * 0.7})"><stop offset="0" stop-color="#6070e1" stop-opacity=".42"/><stop offset=".7" stop-color="#6070e1" stop-opacity="0"/></radialGradient>
</defs><rect width="${W}" height="${H}" fill="url(#n)"/><rect width="${W}" height="${H}" fill="url(#g)"/>`;

const svg = (inner) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${inner}</svg>`);

const mark = (top, height, dot) => {
  const scale = height / LOGO_H;
  return `<g fill="none" transform="translate(${(W - LOGO_W * scale) / 2} ${top - LOGO_TOP * scale}) scale(${scale})">${logoInner.replaceAll(LIT, dot)}</g>`;
};

// Two words go on two lines, the first word on its own.
const lines = (name) => { const cut = name.indexOf(' '); return cut < 0 ? [name] : [name.slice(0, cut), name.slice(cut + 1)]; };

export function card(name, wait, dot, tag) {
  if (!name) {
    let y = (H - (104 + 64 + 62)) / 2;
    const text = line(tag, { size: 62, bold: 500, tight: -0.02, lead: 1, top: y + 104 + 64, centre: W / 2 });
    return svg(mark(y, 104, LIT) + text.svg);
  }
  const words = lines(name), two = words.length > 1;
  const size = two ? 132 : 146, gap = two ? 34 : 56, below = two ? 34 : 44;
  let y = (H - (46.8 + gap + size * 0.96 * words.length + below + 80)) / 2;
  let inner = mark(y, 46.8, dot);
  y += 46.8 + gap;
  for (const word of words) { inner += line(word, { size, bold: 600, tight: -0.055, lead: 0.96, top: y, centre: W / 2 }).svg; y += size * 0.96; }
  y += below;
  const style = { size: 80, bold: 500, tight: -0.04, lead: 1, top: y };
  const left = (W - (28 + 22 + line(wait, { ...style, left: 0 }).width)) / 2;
  return svg(`${inner}<circle cx="${left + 14}" cy="${y + 40}" r="14" fill="${dot}"/>${line(wait, { ...style, left: left + 50 }).svg}`);
}

// Every picture: [where it goes, its drawing].
export function* cards() {
  for (const lang of ['es', 'en']) {
    yield [cardPath(lang), () => card('', '', LIT, T[lang].cardTag)];
    for (const { id, name } of BRIDGES) {
      for (const min of [0, ...Array.from({ length: CARD_MOST - 2 }, (_, i) => i + 3)]) {
        yield [cardPath(lang, id, min), () => card(name[lang], waitWords(min, lang), colour(statusFor(min)))];
      }
    }
  }
}

let ground;
export async function draw(shapes) {
  ground ||= await sharp(svg(GROUND)).removeAlpha().raw().toBuffer();
  return sharp(ground, { raw: { width: W, height: H, channels: 3 } })
    .composite([{ input: shapes }])
    .jpeg({ quality: 84, chromaSubsampling: '4:4:4', mozjpeg: true })
    .toBuffer();
}

async function main() {
  const uses = ['cards.mjs', 'package-lock.json', '../assets/logic.js', '../assets/share.js', '../assets/strings.js', '../assets/styles.css', '../assets/fonts/inter-tight.woff2', '../brand/logo-on-night.svg'];
  const stamp = uses.reduce((hash, file) => hash.update(readFileSync(here(file))), createHash('sha256')).digest('hex');
  const kept = here('.cards'); // what the pictures here were made from
  if (existsSync(kept) && existsSync(here('public/card')) && readFileSync(kept, 'utf8') === stamp) return console.log('share cards: nothing changed');

  const began = Date.now(), list = [...cards()];
  rmSync(here('public/card'), { recursive: true, force: true });
  for (const lang of ['es', 'en']) mkdirSync(here(`public/card/${lang}`), { recursive: true });
  let next = 0, bytes = 0, most = 0;
  await Promise.all(Array.from({ length: availableParallelism() }, async () => {
    while (next < list.length) {
      const [path, shapes] = list[next++];
      const picture = await draw(shapes());
      bytes += picture.length; most = Math.max(most, picture.length);
      writeFileSync(out + path, picture);
    }
  }));
  if (most > 300000) throw new Error(`a share card is ${most} bytes: over 300 KB, chats may not show it`);
  writeFileSync(kept, stamp);
  console.log(`share cards: ${list.length}, ${Math.round(bytes / 1e6)} MB, the largest ${Math.round(most / 1000)} KB, in ${Math.round((Date.now() - began) / 1000)} s`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
