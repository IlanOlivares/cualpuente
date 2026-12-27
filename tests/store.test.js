import { readFileSync } from 'node:fs';
import { T } from '../assets/strings.js';

const read = (file) => readFileSync(file, 'utf8');
// Each field is "### Name (30 characters)" with its text in a fence below.
const fields = (file) => [...read(file).matchAll(/^### (.+) \((\d+) (characters|bytes)\)\n+```text\n([\s\S]*?)\n```/gm)]
  .map(([, name, most, unit, text]) => ({ name, most: Number(most), text, size: unit === 'bytes' ? Buffer.byteLength(text) : [...text].length }));
const listings = ['app/store/listing.es.md', 'app/store/listing.en.md'];

test.each([...listings.map((f) => [f, 10]), ['app/store/review-notes.md', 1]])('%s keeps to every limit', (file, count) => {
  const all = fields(file);
  expect(all).toHaveLength(count);
  expect(all.filter((f) => f.size > f.most || !f.text).map((f) => `${f.name}: ${f.size}/${f.most}`)).toEqual([]);
});

test.each(listings)('%s names its source and its independence, and stays off the other store', (file) => {
  const all = fields(file);
  for (const f of all.filter((x) => /escription \(?|^Description|^Full/.test(x.name) && x.most === 4000)) {
    expect(f.text).toContain('https://bwt.cbp.gov');
    expect(f.text).toMatch(/No es parte de CBP ni de ningún gobierno|not part of CBP or any government/);
  }
  expect(all.map((f) => f.text).join(' ')).not.toMatch(/android|iphone|\bios\b|google|apple/i);
});

test('keywords repeat nothing from the name or subtitle, and none is under three letters', () => {
  for (const file of listings) {
    const get = (name) => fields(file).find((f) => f.name === name).text.toLowerCase();
    const words = get('Keywords').split(',');
    expect(new Set(words).size).toBe(words.length);
    expect(words.filter((w) => w.length < 3 || w !== w.trim() || `${get('Name')} ${get('Subtitle')}`.split(/[\s:,]+/).includes(w))).toEqual([]);
  }
});

test('the review notes and screenshot list use the app’s own words', () => {
  const notes = read('app/store/review-notes.md');
  for (const lang of ['es', 'en']) for (const word of [T[lang].alertAsk, T[lang].about, T[lang].mode.walk]) expect(notes).toContain(word);
});

test('the pages the app links to exist, with nothing left to fill in', () => {
  const about = read('app/src/app/about.tsx');
  for (const path of ['privacidad', 'terminos', 'en/privacy', 'en/terms']) {
    expect(about).toContain(`https://cualpuente.com/${path}/`);
    const page = read(`${path}/index.html`);
    expect(page).toContain(`<link rel="canonical" href="https://cualpuente.com/${path}/">`);
    expect(page).not.toMatch(/\[\[|undefined|noindex|Borrador|Draft/);
  }
});
