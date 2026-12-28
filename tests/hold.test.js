// The night of 27 December 2026: after midnight CBP blanked every bridge but one.
import fixture from '../scripts/fixtures/cbp-2026-12-26.json';
import { hasGaps, hold } from '../assets/derive.js';
import { rank, verdict } from '../assets/logic.js';
import { normalize } from '../assets/normalize.js';
import { propsAt, timeline } from '../app/src/widgets/answers';
import { checkAlerts } from '../worker/src/alerts.js';
import { collect } from '../worker/src/index.js';

const iso = (hhmm) => `2026-12-28T${hhmm}:00.000Z`;
const at = (hhmm) => Date.parse(iso(hhmm));
const pdn = { car: 70, ready: 65, sentri: 1, walk: 5, walkReady: 5 };
const zaragoza = { car: null, ready: 65, sentri: 25, walk: 5, walkReady: null };
const none = { car: null, ready: null, sentri: null, walk: null, walkReady: null };
const recent = [
  { t: iso('06:10'), at: iso('06:00'), b: { pdn: { ...pdn, sentri: 5 }, zaragoza, bota: { ...none, car: 85 } } },
  { t: iso('06:15'), at: iso('06:00'), b: { pdn, zaragoza, bota: { ...none, car: 85 } } },
  { t: iso('06:25'), at: iso('06:00'), b: { pdn, zaragoza, bota: { ...none, car: 80 } } },
  { t: iso('07:20'), at: iso('07:00'), b: { pdn: none, zaragoza: none, bota: { ...none, car: 60 } } },
];
const blank = Object.fromEntries(Object.keys(none).map((k) => [k, { state: 'pending' }]));
const reading = {
  fetched: iso('07:20'), source: '',
  bridges: {
    pdn: { status: 'Open', lanes: blank }, zaragoza: { status: 'Open', lanes: blank },
    bota: { status: 'Open', lanes: { ...blank, ...Object.fromEntries(['ready', 'sentri', 'walk', 'walkReady'].map((k) => [k, { state: 'closed' }])), car: { state: 'open', min: 60, open: 2, at: iso('07:00') } } },
  },
};

test('a blank bridge keeps its last numbers, from when they were first seen', () => {
  const { bridges } = hold(reading, recent, at('07:30'));
  expect(bridges.pdn.lanes.car).toEqual({ state: 'open', min: 70, open: null, at: iso('06:15'), held: true });
  expect(bridges.zaragoza.lanes.sentri).toMatchObject({ min: 25, at: iso('06:10') });
  expect(bridges.zaragoza.lanes.car).toEqual({ state: 'pending' }); // it was closed: nothing to keep
  expect(bridges.bota).toEqual(reading.bridges.bota);
  expect(reading.bridges.pdn.lanes.car).toEqual({ state: 'pending' });
  const rows = rank({ bridges }, 'car', null);
  expect(rows.filter((r) => r.held).map((r) => r.id)).toEqual(['pdn']);
});

test('90 minutes after they were first seen, there is no reading again', () => {
  expect(hold(reading, recent, at('07:44')).bridges.pdn.lanes.car.min).toBe(70);
  expect(hold(reading, recent, at('07:45')).bridges.pdn.lanes.car).toEqual({ state: 'pending' });
});

test('another bridge updating does not make an old number look newer', () => {
  const late = { t: iso('07:05'), at: iso('07:00'), b: { ...recent[2].b, bota: { ...none, car: 60 } } };
  const list = [{ ...recent[2], s: { pdn: iso('06:00'), bota: iso('06:00') } }, { ...late, s: { pdn: iso('06:00'), bota: iso('07:00') } }];
  expect(hold(reading, list, at('07:10')).bridges.pdn.lanes.car.at).toBe(iso('06:25'));
});

test('nothing changes without gaps, without a history or without a reading', () => {
  const full = normalize(fixture, '2026-12-26T21:54:48.000Z');
  expect(hasGaps(full)).toBe(false);
  expect(hold(full, recent)).toBe(full);
  expect(hold(reading, [])).toBe(reading);
  expect(hold(null, recent)).toBeNull();
});

const ports = structuredClone(fixture);
for (const p of ports) {
  if (p.port_number === '240204') p.port_status = 'Closed';
  if (!['240202', '240204'].includes(p.port_number)) continue;
  for (const group of [p.passenger_vehicle_lanes, p.pedestrian_lanes]) {
    for (const l of Object.values(group)) if (l && typeof l === 'object') Object.assign(l, { operational_status: 'Update Pending', delay_minutes: '', lanes_open: '', update_time: '' });
  }
}

test('a bridge CBP marks closed is closed, not without a reading', () => {
  const { bridges } = normalize(ports, '2026-12-26T21:54:48.000Z');
  expect(bridges.stanton.lanes.sentri).toEqual({ state: 'closed' });
  expect(bridges.pdn.lanes.sentri).toEqual({ state: 'pending' });
});

test('the server saves each bridge\'s own stamp, and never saves a held number', async () => {
  const kv = { recent: JSON.stringify(recent) };
  const env = { DATA: { get: async (k) => kv[k] ?? null, put: async (k, v) => { kv[k] = v; } } };
  global.fetch = jest.fn(async () => Response.json(ports));
  await collect(env);
  const last = JSON.parse(kv.recent).pop();
  expect(Object.keys(last.s)).toContain('bota');
  expect(last.s.pdn).toBeUndefined();
  expect(last.b.pdn).toEqual(none);
  expect(kv.latest).not.toContain('held');
});

test('an alert never fires on a held number', async () => {
  let asked;
  const DB = { prepare: (sql) => ({ bind: (...v) => ({ sql, v }) }), batch: async (steps) => { asked = JSON.parse(steps[1].v[0]); return [{}, { results: [] }]; } };
  await checkAlerts({ DB, BY_TOKEN: {}, BY_ADDRESS: {} }, reading, recent, at('07:30'));
  expect(asked).toEqual([{ bridge: 'bota', mode: 'car', min: 60 }]);
});

test('a widget marks a held number old, drops it on time, and never lists it beside a current one', () => {
  const known = { reading, recent, minutes: null }, choice = { mode: 'ready', area: null, lang: 'es' };
  const held = propsAt(known, choice, at('07:30')).cells['ready.none'];
  expect(held).toMatchObject({ wait: '1 h 5 min', old: true, read: 'Lectura vieja: 11:15 pm' });
  const car = propsAt(known, choice, at('07:30')).cells['car.none'];
  expect([car.old, car.wait, car.rows]).toEqual([false, '1 h', []]);
  const entries = timeline(known, choice, at('07:30'));
  const cellAt = (ms) => entries.filter((e) => e.date.getTime() <= ms).pop().props.cells['ready.none'];
  expect(cellAt(at('07:39')).wait).toBe('1 h 5 min');
  expect(cellAt(at('07:46')).name).toBe('Sin lectura');
  expect(verdict(rank(reading, 'ready', null))).toBeNull();
});
