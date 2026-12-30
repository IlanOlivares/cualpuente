// Shared links: how they are made, and what the server answers.
import { existsSync, readFileSync } from 'node:fs';
import { BRIDGES, MODES } from '../assets/logic.js';
import { cardPath, readShare, shareLink } from '../assets/share.js';
import { T } from '../assets/strings.js';
import worker from '../worker/src/index.js';

const NOW = Date.parse('2026-12-30T16:40:00Z'), MIN = 60000; // 9:40 am in El Paso
const iso = (ms) => new Date(ms).toISOString();
const lanes = (min, more) => Object.fromEntries([...MODES, 'walkReady'].map((m) => [m, { state: 'open', min, open: 2, at: iso(NOW - 40 * MIN), ...more }]));
// CBP's stamp is 9:00; we first saw the reading at 9:35.
const saved = (min, more, recent = [{ t: iso(NOW - 5 * MIN), at: iso(NOW - 40 * MIN), b: {} }]) => ({
  checked: iso(NOW), recent, drive: null,
  latest: { fetched: iso(NOW), source: '', bridges: Object.fromEntries(BRIDGES.map((b) => [b.id, { port: '', status: '', hours: '', notice: '', lanes: lanes(min, more) }])) },
});

let kv, reads;
const open = async (url, now = NOW) => {
  jest.spyOn(Date, 'now').mockReturnValue(now);
  const env = { DATA: { get: async (k) => { reads.push(k); return k in kv ? JSON.stringify(kv[k]) : null; } } };
  const res = await worker.fetch(new Request(url), env);
  const html = await res.text();
  const tag = (name) => (new RegExp(`(?:property|name)="${name}" content="([^"]*)"`).exec(html) || [])[1];
  return { status: res.status, to: res.headers.get('location'), html, tag, title: (/<title>(.*)<\/title>/.exec(html) || [])[1], go: (/location\.replace\("(.*)"\)/.exec(html) || [])[1] };
};
beforeEach(() => { kv = { now: saved(25) }; reads = []; });
afterEach(() => jest.restoreAllMocks());

test('a link reads back as what it was made from, for every bridge, lane and language', () => {
  for (const { id } of BRIDGES) for (const mode of MODES) for (const lang of ['es', 'en']) {
    expect(readShare(new URL(shareLink(id, mode, lang, NOW)).pathname)).toEqual({ lang, bridge: id, mode, at: NOW });
  }
});

test('every five minutes gives a new link, and it holds nothing else', () => {
  expect(shareLink('zaragoza', 'ready', 'es', NOW)).toMatch(/^https:\/\/ir\.cualpuente\.com\/zaragoza\/ready\/[0-9a-z]{5}$/);
  expect(shareLink('zaragoza', 'ready', 'es', NOW + 4 * MIN)).toBe(shareLink('zaragoza', 'ready', 'es', NOW));
  expect(shareLink('zaragoza', 'ready', 'es', NOW + 5 * MIN)).not.toBe(shareLink('zaragoza', 'ready', 'es', NOW));
  expect(shareLink('zaragoza', 'ready', 'es', NOW + 24 * 60 * MIN)).not.toBe(shareLink('zaragoza', 'ready', 'es', NOW));
});

test.each([
  ['es', 'car', 'Zaragoza, 25 min en carril general, a las 9:35 am'], ['es', 'ready', 'Zaragoza, 25 min en Ready Lane, a las 9:35 am'],
  ['es', 'sentri', 'Zaragoza, 25 min en SENTRI, a las 9:35 am'], ['es', 'walk', 'Zaragoza, 25 min a pie, a las 9:35 am'],
  ['en', 'car', 'Zaragoza, 25 min in the general lanes, at 9:35 am'], ['en', 'ready', 'Zaragoza, 25 min in the Ready Lane, at 9:35 am'],
  ['en', 'sentri', 'Zaragoza, 25 min in SENTRI, at 9:35 am'], ['en', 'walk', 'Zaragoza, 25 min on foot, at 9:35 am'],
])('%s, %s: the wait, its time and its picture', async (lang, mode, title) => {
  const url = shareLink('zaragoza', mode, lang, NOW), got = await open(url);
  expect(got).toMatchObject({ status: 200, title, go: `https://cualpuente.com/${lang === 'en' ? 'en/' : ''}?lane=${mode}` });
  expect(got.tag('og:title')).toBe(title);
  expect(got.tag('og:image:alt')).toBe(title);
  expect(got.tag('og:url')).toBe(url);
  expect(got.tag('og:image')).toBe(`https://ir.cualpuente.com/card/${lang}/zaragoza-25.jpg`);
  expect(got.tag('og:description')).toBe(T[lang].cardAbout);
  expect(got.tag('robots')).toBe('noindex');
  expect(got.html).toContain(`<a href="${got.go}">${T[lang].cardOpen}</a>`);
  expect(got.html).not.toMatch(/http-equiv/i);
  expect(reads).toEqual(['now']);
});

const plain = (got, lang = 'es') => {
  expect(got.status).toBe(200);
  expect(got.title).toBe(T[lang].cardPlain);
  expect(got.tag('og:image')).toBe(`https://ir.cualpuente.com/card/${lang}/plain.jpg`);
  expect(got.html).not.toMatch(/\d min/);
};

test('no line, and more than three hours', async () => {
  kv.now = saved(1);
  let got = await open(shareLink('pdn', 'walk', 'es', NOW));
  expect(got.title).toBe('Santa Fe, sin fila a pie, a las 9:35 am');
  expect(got.tag('og:image')).toMatch(/\/es\/pdn-0\.jpg$/);
  kv.now = saved(180);
  expect((await open(shareLink('pdn', 'car', 'en', NOW))).tag('og:image')).toMatch(/\/en\/pdn-180\.jpg$/);
  kv.now = saved(185);
  got = await open(shareLink('pdn', 'car', 'en', NOW));
  expect(got.title).toBe('Paso del Norte, 3 h 5 min in the general lanes, at 9:35 am');
  expect(got.tag('og:image')).toMatch(/\/en\/plain\.jpg$/);
});

test('a link older than 90 minutes never shows a wait, nor does one from a clock set wrong', async () => {
  expect((await open(shareLink('zaragoza', 'ready', 'es', NOW - 85 * MIN))).title).toContain('25 min');
  plain(await open(shareLink('zaragoza', 'ready', 'es', NOW - 90 * MIN)));
  plain(await open(shareLink('zaragoza', 'ready', 'en', NOW - 400 * 24 * 60 * MIN)), 'en');
  plain(await open(shareLink('zaragoza', 'ready', 'es', NOW + 24 * 60 * MIN)));
});

test('without a fresh reading the card is plain', async () => {
  const link = shareLink('zaragoza', 'ready', 'es', NOW);
  for (const state of ['closed', 'na', 'pending']) { kv.now = saved(null, { state }); plain(await open(link)); }
  kv.now = saved(25, { at: iso(NOW - 100 * MIN) }, []); plain(await open(link));
  kv = {}; plain(await open(link));
});

test('a reading CBP blanked stands in with its own time, as on the site', async () => {
  const at = iso(NOW - 60 * MIN);
  kv.now = saved(null, { state: 'pending' }, [{ t: iso(NOW - 55 * MIN), at, b: { zaragoza: { ready: 40 } } }]);
  expect((await open(shareLink('zaragoza', 'ready', 'es', NOW))).title).toBe('Zaragoza, 40 min en Ready Lane, a las 8:45 am');
});

test.each([
  ['/', '/'], ['/en', '/en/'], ['/en/', '/en/'], ['/moon/car/3kfab', '/'], ['/pdn/boat/3kfab', '/'], ['/pdn/car', '/'], ['/en/pdn/car/!!', '/en/'], ['/pdn/car/3kfab/more', '/'],
])('ir.cualpuente.com%s goes to the site', async (path, to) => {
  expect(await open(`https://ir.cualpuente.com${path}`)).toMatchObject({ status: 302, to: `https://cualpuente.com${to}` });
});

test("the server's own address keeps answering as before", async () => {
  expect((await open('https://cualpuente.x.workers.dev/nothing')).status).toBe(404);
  expect((await open('https://cualpuente.x.workers.dev/now.json')).status).toBe(200);
});

test("a plain card's title is the site's own, and pictures stop at three hours", () => {
  for (const [file, lang] of [['index.html', 'es'], ['en/index.html', 'en']]) expect(readFileSync(file, 'utf8')).toContain(`<meta property="og:title" content="${T[lang].cardPlain}">`);
  expect(cardPath('es', 'bota', 2)).toBe('/card/es/bota-0.jpg');
  expect(cardPath('es', 'bota', 181)).toBe('/card/es/plain.jpg');
  if (existsSync('worker/public/card')) for (const min of [0, 3, 180]) expect(existsSync(`worker/public${cardPath('en', 'santa-teresa', min)}`)).toBe(true);
});
