import { readFileSync } from 'node:fs';
import fixture from '../scripts/fixtures/cbp-2026-12-26.json';
import config from '../app/app.json';
import { BRIDGES, MODES, ORIGINS, rank, verdict } from '../assets/logic.js';
import { normalize } from '../assets/normalize.js';
import { T, clock, dur, waitWords } from '../assets/strings.js';
import { AREAS, nearestArea, propsAt, timeline } from '../app/src/widgets/answers';

const FETCHED = '2026-12-26T21:54:48.000Z';
const NOW = Date.parse(FETCHED);
const reading = normalize(fixture, FETCHED);
const minutes = { oriente: { zaragoza: 9, bota: 31, pdn: 44, stanton: 43, 'santa-teresa': 70 } };
const known = { reading, recent: [], minutes };
const choice = { mode: 'ready', area: 'oriente', lang: 'es' };
const name = (id, lang) => BRIDGES.find((b) => b.id === id).name[lang];

test('every lane and area shows the bridge, wait and next two that the site ranks', () => {
  let checked = 0;
  for (const lang of ['es', 'en']) {
    const { cells } = propsAt(known, { ...choice, lang }, NOW);
    for (const mode of MODES) {
      for (const area of AREAS) {
        const origin = ORIGINS.find((o) => o.id === area) || null;
        const ranked = rank(reading, mode, origin, minutes);
        const { best } = verdict(ranked);
        const cell = cells[`${mode}.${area}`];
        expect([cell.name, cell.wait]).toEqual([name(best.id, lang), waitWords(best.min, lang)]);
        expect(cell.url).toBe(`cualpuente://bridge/${best.id}?lane=${mode}`);
        expect(cell.rows.map((r) => r.say)).toEqual(ranked.slice(1).filter((r) => r.min !== null).slice(0, 2)
          .map((r) => `${name(r.id, lang)}. ${dur(origin ? r.total : r.min, lang)}`));
        for (const r of cell.rows) expect(r.say.startsWith(`${r.name}. ${r.time}`)).toBe(true);
        checked += 1;
      }
    }
  }
  expect(checked).toBe(2 * 4 * 5);
});

test('every cell of every entry shows a reading time', () => {
  for (const { props } of timeline(known, choice, NOW)) {
    for (const cell of Object.values(props.cells)) { expect(cell.at).not.toBe(''); expect(cell.read).toContain(cell.at); }
  }
});

test('a widget nobody refreshes turns stale at 90 minutes, then names the day', () => {
  const entries = timeline(known, choice, NOW);
  const cellAt = (ms) => entries.filter((e) => e.date.getTime() <= ms).pop().props.cells['ready.oriente'];
  const at = rank(reading, 'ready', ORIGINS[3], minutes)[0].at, seen = Date.parse(at), min = 60000;
  expect(cellAt(seen + 89 * min).old).toBe(false);
  expect(cellAt(seen + 89 * min).read).toBe(`Actualizado ${clock(at, 'es')}`);
  expect(cellAt(seen + 91 * min).old).toBe(true);
  expect(cellAt(seen + 91 * min).read).toBe(`Lectura vieja: ${clock(at, 'es')}`);
  expect(cellAt(seen + 13 * 60 * min).read).toBe('Lectura vieja: 26 dic');
  expect(entries.length).toBeLessThan(30);
});

test('no open lane says so, and still opens the app', () => {
  const closed = { ...reading, bridges: Object.fromEntries(Object.entries(reading.bridges).map(([id, b]) => [id, { ...b, lanes: {} }])) };
  const cell = propsAt({ ...known, reading: closed }, choice, NOW).cells['sentri.none'];
  expect(cell).toMatchObject({ name: 'Sin lectura', wait: '', dot: '', rows: [], url: 'cualpuente://' });
});

test('"my location" becomes the nearest named area', () => {
  for (const o of ORIGINS) expect(nearestArea({ lat: o.lat + 0.003, lng: o.lng - 0.003 })).toBe(o.id);
});

test('nothing handed to a widget holds a position', () => {
  expect(JSON.stringify(timeline(known, choice, NOW))).not.toMatch(/"(lat|lng)"|-106\.|31\.[67]\d/);
});

test('the sentence shown before the first launch is the shared one', () => {
  for (const os of ['ios', 'android']) {
    expect(readFileSync(`${__dirname}/../app/src/widgets/bridges.${os}.tsx`, 'utf8')).toContain(`open: '${T.es.widgetOpen}'`);
  }
});

test('the choices in the widget settings are the shared words, and each leads to an answer', () => {
  const plugin = config.expo.plugins.find((p) => p[0] === 'expo-widgets')[1];
  const { cells } = propsAt(known, choice, NOW);
  const same = { name: T.es.widgetSame, value: 'app' };
  for (const w of plugin.widgets) {
    const { lane, area } = w.ios.configuration.parameters;
    expect(lane.values).toEqual([same, ...MODES.map((m) => ({ name: T.es.mode[m], value: m }))]);
    expect(area.values).toEqual([same, ...ORIGINS.map((o) => ({ name: o.name.es, value: o.id })), { name: T.es.noOrigin, value: 'none' }]);
    expect([lane.default, area.default]).toEqual(['app', 'app']);
    for (const l of lane.values.slice(1)) for (const a of area.values.slice(1)) expect(cells[`${l.value}.${a.value}`]).toBeDefined();
  }
});

test('nothing handed to a widget is null or missing, even with every lane closed: iOS would refuse the update', () => {
  const shut = structuredClone(reading);
  for (const b of Object.values(shut.bridges)) for (const k of Object.keys(b.lanes)) b.lanes[k] = { state: 'closed' };
  const holes = (v, at) => (v === null || v === undefined ? [at] : typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => holes(x, `${at}.${k}`)) : []);
  for (const r of [reading, shut]) {
    for (const area of ['oriente', null]) {
      for (const { props } of timeline({ reading: r, recent: [], minutes: null }, { ...choice, area }, NOW)) expect(holes(props, 'props')).toEqual([]);
    }
  }
});

test('a bridge someone keeps leads every lane where it is open, and the others follow without it', () => {
  let led = 0, shut = 0;
  for (const lang of ['es', 'en']) {
    const { cells } = propsAt(known, { ...choice, lang, bridge: 'zaragoza' }, NOW);
    for (const mode of MODES) for (const area of AREAS) {
      const ranked = rank(reading, mode, ORIGINS.find((o) => o.id === area) || null, minutes);
      const cell = cells[`${mode}.${area}`], open = ranked.find((r) => r.id === 'zaragoza').min !== null;
      expect(cell.name).toBe(name(open ? 'zaragoza' : verdict(ranked).best.id, lang));
      expect(cell.rows.map((r) => r.name)).not.toContain(cell.name);
      if (open) { led += 1; expect(cell.say.startsWith(T[lang].sayMine(cell.name))).toBe(true); }
      else { shut += 1; expect(cell.say).toContain(T[lang].mineShut(name('zaragoza', lang), ranked.find((r) => r.id === 'zaragoza').state)); }
    }
  }
  expect(led).toBeGreaterThan(0);
  expect(led + shut).toBe(2 * 4 * 5);
});
