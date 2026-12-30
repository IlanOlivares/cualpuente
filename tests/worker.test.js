import { readFileSync } from 'node:fs';
import fixture from '../scripts/fixtures/cbp-2026-12-26.json';
import worker, { JOBS, typical, typicalFrom } from '../worker/src/index.js';

const HOUR = 3600000, DAY = 24 * HOUR;
const store = (kv) => ({ get: async (k) => kv[k] ?? null, put: async (k, v) => { kv[k] = v; } });
beforeEach(() => { jest.spyOn(console, 'log').mockImplementation(() => {}); });
afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

test('every timer in wrangler.toml has its jobs, and the other way round', () => {
  const crons = JSON.parse(/^crons = (\[.*\])$/m.exec(readFileSync('worker/wrangler.toml', 'utf8'))[1]);
  expect(Object.keys(JOBS).sort()).toEqual(crons.sort());
});

test('settings for the whole Worker come before the first heading, or Cloudflare ignores them', () => {
  const toml = readFileSync('worker/wrangler.toml', 'utf8');
  expect(toml.indexOf('\nworkers_dev')).toBeGreaterThan(0);
  expect(toml.indexOf('\nworkers_dev')).toBeLessThan(toml.search(/^\[/m));
});

// Five weeks of readings at uneven moments, with a six-hour gap in the record.
const start = Date.parse('2026-11-01T00:00:00Z');
const all = [];
for (let ms = start, n = 0; ms < start + 35 * DAY; ms += (7 + (n * 13) % 50) * 60000, n += 1) {
  if (ms > start + 20 * DAY && ms < start + 20 * DAY + 6 * HOUR) continue;
  all.push({ t: new Date(ms).toISOString(), b: { pdn: { car: (n * 17) % 90, walk: n % 5 ? n % 12 : null } } });
}

test('the usual day kept up hour by hour is the one worked out from every reading', async () => {
  const kv = {}, reads = [];
  const DATA = store(kv), env = { DATA: { ...DATA, get: (k) => { reads.push(k); return DATA.get(k); } } };
  let given = 0;
  for (let now = start + 10 * 60000; now < start + 35 * DAY; now += HOUR) {
    for (; given < all.length && Date.parse(all[given].t) <= now; given += 1) {
      const key = `day:${all[given].t.slice(0, 10)}`;
      kv[key] = JSON.stringify([...JSON.parse(kv[key] || '[]'), all[given]]);
    }
    reads.length = 0;
    await typical(env, now);
    if (now > start + DAY) expect(reads).toHaveLength(3);
  }
  const now = start + 10 * 60000 + (35 * 24 - 1) * HOUR;
  const oldest = Date.parse(new Date(now - 28 * DAY).toISOString().slice(0, 10));
  // Everything since four weeks ago, and the reading that was showing as they began.
  const from = all.findIndex((e) => Date.parse(e.t) >= oldest) - 1;
  expect(JSON.parse(kv.typical)).toEqual(typicalFrom(all.slice(from).filter((e) => Date.parse(e.t) <= now), now));
  expect(JSON.parse(kv.hours)[0].ms).toBeGreaterThanOrEqual(oldest);
});

test('each timer does its own work and one failing job does not stop another', async () => {
  const kv = {};
  global.fetch = jest.fn(async (url) => (String(url).includes('cbp.gov') ? Response.json(fixture) : new Response('', { status: 500 })));
  await worker.scheduled({ cron: '*/15 * * * *' }, { DATA: store(kv), TOMTOM_KEY: 'test' });
  expect(kv).toEqual({});
  await worker.scheduled({ cron: '*/5 * * * *' }, { DATA: store(kv) });
  expect(Object.keys(kv)).toEqual(expect.arrayContaining(['latest', 'recent', 'last']));
  await worker.scheduled({ cron: '10 * * * *' }, { DATA: store(kv) });
  expect(kv.typical).toBeDefined();
}, 20000);

describe('the one answer for the app', () => {
  const run = async (kv, at, feed = fixture) => {
    jest.useFakeTimers({ now: Date.parse(at), doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'nextTick', 'queueMicrotask'] });
    global.fetch = jest.fn(async () => Response.json(feed));
    await worker.scheduled({ cron: '*/5 * * * *' }, { DATA: store(kv) });
    return kv.now && JSON.parse(kv.now);
  };

  test('holds the same reading and history as the separate files, and the drive', async () => {
    const drive = { at: '2026-12-26T21:50:00.000Z', minutes: { centro: { pdn: 8 } } };
    const kv = { drive: JSON.stringify(drive) };
    const now = await run(kv, '2026-12-26T21:55:00.000Z');
    expect(now).toEqual({ checked: '2026-12-26T21:55:00.000Z', latest: JSON.parse(kv.latest), recent: JSON.parse(kv.recent), drive });
    const res = await worker.fetch(new Request('https://x.test/now.json'), { DATA: store(kv) });
    expect(await res.json()).toEqual(now);
  });

  test('says CBP was checked at least every ten minutes, without a write on every run', async () => {
    const kv = {};
    await run(kv, '2026-12-26T21:55:00.000Z');
    expect((await run(kv, '2026-12-26T22:00:01.000Z')).checked).toBe('2026-12-26T21:55:00.000Z');
    const later = await run(kv, '2026-12-26T22:05:00.000Z');
    expect(later.checked).toBe('2026-12-26T22:05:00.000Z');
    expect(later.recent).toHaveLength(1);
  });

  test('follows a change that is not in the minutes at once, such as the lanes open', async () => {
    const kv = {};
    await run(kv, '2026-12-26T21:55:00.000Z');
    const feed = structuredClone(fixture);
    feed.find((p) => p.port_number === '240202').passenger_vehicle_lanes.standard_lanes.lanes_open = '9';
    expect((await run(kv, '2026-12-26T22:00:00.000Z', feed)).latest.bridges.pdn.lanes.car.open).toBe(9);
  });

  test('keeps its last time when CBP does not answer, and a refused write stops nothing else', async () => {
    const kv = {};
    await run(kv, '2026-12-26T21:55:00.000Z');
    global.fetch = jest.fn(async () => new Response('', { status: 503 }));
    await worker.scheduled({ cron: '*/5 * * * *' }, { DATA: store(kv) });
    expect(JSON.parse(kv.now).checked).toBe('2026-12-26T21:55:00.000Z');
    const other = {}, { get, put } = store(other);
    global.fetch = jest.fn(async () => Response.json(fixture));
    await worker.scheduled({ cron: '*/5 * * * *' }, { DATA: { get, put: async (k, v) => { if (k === 'now') throw new Error('refused'); return put(k, v); } } });
    expect(Object.keys(other)).toEqual(expect.arrayContaining(['latest', 'recent', 'last']));
  });
});
