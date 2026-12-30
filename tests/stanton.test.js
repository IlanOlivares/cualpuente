// The evening of 29 December 2026: CBP filed Stanton's reading under the general
// lane and marked SENTRI closed. Stanton is SENTRI only going north.
import misfiled from '../scripts/fixtures/cbp-2026-12-29-stanton.json';
import { chartShape, hold, hourChange, pastWait } from '../assets/derive.js';
import { ORIGINS, laneFor, rank } from '../assets/logic.js';
import { normalize, onlyRealLanes } from '../assets/normalize.js';
import { AREAS, timeline } from '../app/src/widgets/answers';
import { typicalFrom } from '../worker/src/index.js';

const NOW = Date.parse('2026-12-30T01:50:00.000Z');
const reading = normalize(misfiled, new Date(NOW).toISOString());
const none = { car: null, ready: null, sentri: null, walk: null, walkReady: null };
const entry = (t, stanton) => ({ t, at: '2026-12-30T01:00:00.000Z', b: { stanton: { ...none, ...stanton } }, s: { stanton: '2026-12-30T01:00:00.000Z' } });
const recent = [
  entry('2026-12-30T00:55:35.127Z', { sentri: 3 }),
  ...['01:00:35.077', '01:10:34.784', '01:20:34.784'].map((t) => entry(`2026-12-30T${t}Z`, { car: 3 })),
];
// What version 1.0 saved that evening.
const old = { ...reading, bridges: { ...reading.bridges, stanton: { ...reading.bridges.stanton, lanes: {
  car: { state: 'open', min: 3, open: 3, at: '2026-12-30T01:00:00.000Z' }, ready: { state: 'na' }, sentri: { state: 'closed' }, walk: { state: 'na' }, walkReady: { state: 'na' },
} } } };

test('the feed really had the mistake', () => {
  const { passenger_vehicle_lanes: cars } = misfiled.find((p) => p.port_number === '240204');
  expect(cars.standard_lanes.delay_minutes).toBe('3');
  expect(cars.NEXUS_SENTRI_lanes.operational_status).toBe('Lanes Closed');
});

test('no lane but SENTRI is ever open at Stanton, in a new reading or a saved one', () => {
  for (const data of [reading, onlyRealLanes(old), hold(onlyRealLanes(old), recent, NOW)]) {
    for (const mode of ['car', 'ready', 'walk']) {
      expect(laneFor(data.bridges.stanton, mode).state).toBe('na');
      for (const from of [null, ...ORIGINS]) expect(rank(data, mode, from).find((r) => r.id === 'stanton').min).toBeNull();
    }
  }
  expect(laneFor(reading.bridges.stanton, 'sentri').state).toBe('pending');
  expect(onlyRealLanes(reading)).toEqual(reading);
});

test('the widgets never name Stanton outside SENTRI', () => {
  for (const lang of ['es', 'en']) {
    for (const { props } of timeline({ reading, recent, minutes: null }, { mode: 'car', area: 'centro', lang, bridge: 'stanton' }, NOW)) {
      for (const mode of ['car', 'ready', 'walk']) for (const area of AREAS) {
        const cell = props.cells[`${mode}.${area}`];
        expect([cell.name, ...cell.rows.map((r) => r.name)]).not.toContain('Stanton');
      }
    }
  }
});

test('wrong numbers already saved do not reach the chart, the trend or the usual day', () => {
  expect(recent.map((r) => pastWait(r, 'stanton', 'car'))).toEqual([null, null, null, null]);
  expect(chartShape(recent, 'stanton', 'car', null)).toBeNull();
  expect(hourChange(recent, 'stanton', 'car', '2026-12-30T02:00:00.000Z', 5)).toBeNull();
  // The same mistake at the same hour, four days running.
  const days = [0, 1, 2, 3].flatMap((d) => ['car', 'sentri'].map((lane, i) => ({
    t: new Date(Date.parse('2026-12-21T18:05:00Z') + d * 86400000 + i * 3600000).toISOString(), b: { stanton: { ...none, [lane]: 3 } },
  })));
  const { wk } = typicalFrom(days, NOW).kinds;
  expect(wk.stanton.car).toBeUndefined();
  expect(wk.stanton.sentri.some((v) => v === 3)).toBe(true);
});

test('SENTRI at Stanton keeps its last real reading, with its own time', () => {
  expect(hold(reading, recent, NOW).bridges.stanton.lanes.sentri).toMatchObject({ min: 3, held: true, at: '2026-12-30T00:55:35.127Z' });
});
