import fixture from '../scripts/fixtures/cbp-2026-12-26.json';
import { MODES, ORIGINS, BRIDGES, rank, verdict, statusFor, tollFor, laneFor } from '../assets/logic.js';
import { normalize, parseUpdateTime, PORTS } from '../assets/normalize.js';

const data = normalize(fixture, '2026-12-26T21:54:48.000Z');

// Best bridge and its total for every lane and starting area in the fixture,
// recorded from the live site's code on 27 Dec 2026.
const EXPECTED = {
  car: { none: ['bota', 80], centro: ['pdn', 85], pronaf: ['bota', 84], misiones: ['bota', 99], oriente: ['bota', 115] },
  ready: { none: ['zaragoza', 50], centro: ['pdn', 83], pronaf: ['zaragoza', 82], misiones: ['zaragoza', 71], oriente: ['zaragoza', 57] },
  sentri: { none: ['zaragoza', 1], centro: ['pdn', 8], pronaf: ['stanton', 13], misiones: ['zaragoza', 22], oriente: ['zaragoza', 8] },
  walk: { none: ['bota', 5], centro: ['pdn', 11], pronaf: ['bota', 9], misiones: ['zaragoza', 23], oriente: ['zaragoza', 9] },
};

describe('ranking', () => {
  for (const mode of MODES) {
    for (const origin of [null, ...ORIGINS]) {
      const name = origin ? origin.id : 'none';
      test(`${mode} from ${name}`, () => {
        const rows = rank(data, mode, origin);
        const { best, next, diff } = verdict(rows);
        expect([best.id, best.total]).toEqual(EXPECTED[mode][name]);
        expect(rows).toHaveLength(BRIDGES.length);
        for (const r of rows.filter((x) => x.total !== null)) {
          const port = fixture.find((p) => PORTS[p.port_number] === r.id);
          const raw = mode === 'walk' ? port.pedestrian_lanes.standard_lanes
            : port.passenger_vehicle_lanes[{ car: 'standard_lanes', ready: 'ready_lanes', sentri: 'NEXUS_SENTRI_lanes' }[mode]];
          expect(r.min).toBe(Number(raw.delay_minutes)); // what CBP published
          expect(r.total).toBe(r.min + r.drive);
        }
        if (origin && next) expect(diff).toBeGreaterThanOrEqual(0);
      });
    }
  }

  test('a measured drive replaces the estimate, bridge by bridge', () => {
    const rows = rank(data, 'car', ORIGINS[0], { centro: { pdn: 200 } });
    expect(rows.find((r) => r.id === 'pdn').drive).toBe(200);
    expect(rows.find((r) => r.id === 'bota').drive).toBe(rank(data, 'car', ORIGINS[0]).find((r) => r.id === 'bota').drive);
    expect(verdict(rows).best.id).not.toBe('pdn');
  });

  test('bridges without an open lane come last; none open means no verdict', () => {
    const shut = { bridges: { pdn: { lanes: { car: { state: 'closed' } } }, zaragoza: { lanes: { car: { state: 'open', min: 90 } } } } };
    expect(rank(shut, 'car', null).map((r) => r.id)).toEqual(['zaragoza', 'santa-teresa', 'pdn', 'stanton', 'bota']);
    expect(verdict(rank({ bridges: {} }, 'car', null))).toBeNull();
    expect(verdict(rank(null, 'car', null))).toBeNull();
  });

  test('on foot uses the ready walkway when the standard one is shut', () => {
    const open = { state: 'open', min: 4 };
    expect(laneFor({ lanes: { walk: { state: 'closed' }, walkReady: open } }, 'walk')).toBe(open);
  });
});

test.each([[null, 'none'], [0, 'short'], [20, 'short'], [21, 'medium'], [50, 'medium'], [51, 'long']])('status of %s is %s', (min, status) => {
  expect(statusFor(min)).toBe(status);
});

test('tolls: none for SENTRI or Stanton, zero where crossing is free', () => {
  expect(tollFor('pdn', 'car')).toBe(42);
  expect(tollFor('pdn', 'ready')).toBe(42);
  expect(tollFor('zaragoza', 'walk')).toBe(10);
  expect(tollFor('bota', 'car')).toBe(0);
  expect(tollFor('pdn', 'sentri')).toBeNull();
  expect(tollFor('stanton', 'car')).toBeNull();
});

describe('parseUpdateTime', () => {
  const late = '2026-12-27T08:00:00Z'; // 1 am on the 27th in El Paso
  test.each([
    ['At 2:00 pm MST', '12/26/2026', late, '2026-12-26T21:00:00.000Z'],
    ['At 12:00 am MST', '12/26/2026', late, '2026-12-26T07:00:00.000Z'],
    ['At Noon MST', '12/26/2026', late, '2026-12-26T19:00:00.000Z'],
    ['At Midnight MST', '12/27/2026', late, '2026-12-27T07:00:00.000Z'],
    ['At 3:00 pm MDT', '07/04/2026', '2026-07-04T22:00:00Z', '2026-07-04T21:00:00.000Z'],
    // Stamped 11 pm but fetched after midnight, when CBP's date has moved on.
    ['At 11:00 pm MST', '12/27/2026', '2026-12-27T07:05:00Z', '2026-12-27T06:00:00.000Z'],
  ])('%s on %s', (time, date, fetched, iso) => expect(parseUpdateTime(time, date, fetched)).toBe(iso));

  test('anything it cannot read is null', () => {
    for (const bad of ['', null, 'soon', 'At 2:00 pm XYZ']) expect(parseUpdateTime(bad, '12/26/2026', late)).toBeNull();
  });
});
