import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { alertsApi, checkAlerts, checkReceipts } from '../worker/src/alerts.js';
import worker, { collect } from '../worker/src/index.js';
import fixture from '../scripts/fixtures/cbp-2026-12-26.json';
import { normalize } from '../assets/normalize.js';

const NOW = Date.parse('2026-12-27T03:40:00Z'); // 8:40 pm in El Paso
const MIN = 60000, HOUR = 60 * MIN;
const ME = 'ExponentPushToken[aaaaaaaaaaaaaaaaaaaaaa]';
const YOU = 'ExponentPushToken[bbbbbbbbbbbbbbbbbbbbbb]';

// D1, with a real SQLite underneath.
function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync('worker/migrations/0001_alerts.sql', 'utf8'));
  const prepare = (sql, args = []) => ({
    bind: (...next) => prepare(sql, next),
    all: async () => ({ results: db.prepare(sql).all(...args).map((r) => ({ ...r })) }),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
    now: () => (/RETURNING/.test(sql) ? { results: db.prepare(sql).all(...args).map((r) => ({ ...r })) } : { meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
  });
  return {
    db, prepare: (sql) => prepare(sql),
    batch: async (list) => {
      db.exec('BEGIN');
      try { const out = list.map((s) => s.now()); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
  };
}

const counter = (most) => { const seen = {}; return { limit: async ({ key }) => ({ success: (seen[key] = (seen[key] || 0) + 1) <= most }) }; };
const reading = (min, at = NOW - 40 * MIN, state = 'open') => ({ bridges: { zaragoza: { lanes: { ready: { state, min, at: new Date(at).toISOString() } } } } });
const seenAt835 = [{ t: new Date(NOW - 5 * MIN).toISOString(), at: new Date(NOW - 40 * MIN).toISOString(), b: {} }];

let env, kv, sends, reply, logs;
beforeEach(() => {
  kv = { latest: JSON.stringify(reading(50)), recent: JSON.stringify(seenAt835) };
  env = { DB: d1(), BY_TOKEN: counter(100), BY_ADDRESS: counter(100), DATA: { get: async (k) => kv[k] ?? null, put: async (k, v) => { kv[k] = v; } } };
  sends = []; logs = [];
  reply = (path, body) => (path === 'send' ? body.map((_, i) => ({ status: 'ok', id: `ticket-${sends.length}-${i}` })) : Object.fromEntries(body.ids.map((id) => [id, { status: 'ok' }])));
  global.fetch = jest.fn(async (url, init) => {
    const path = String(url).split('/push/')[1], body = JSON.parse(init.body);
    sends.push({ path, body, headers: init.headers });
    const data = reply(path, body);
    return data instanceof Response ? data : Response.json({ data });
  });
  jest.spyOn(console, 'log').mockImplementation((m) => logs.push(m));
});
afterEach(() => jest.restoreAllMocks());

const call = async (method, path = '/alerts', { token = ME, body, now = NOW } = {}) => {
  const res = await alertsApi(new Request(`https://x.dev${path}`, { method, headers: token ? { authorization: `Bearer ${token}` } : {}, body: body && JSON.stringify(body) }), env, now);
  return { status: res.status, body: res.status === 204 ? null : await res.json() };
};
const wish = { bridge: 'zaragoza', mode: 'ready', below: 30, lang: 'es' };
const count = (table = 'alerts') => env.DB.db.prepare(`SELECT COUNT(*) n FROM ${table}`).get().n;

test('an alert is stored for 12 hours, listed for its own phone only, and removed only by it', async () => {
  const made = await call('POST', '/alerts', { body: wish });
  expect(made).toMatchObject({ status: 201, body: { bridge: 'zaragoza', mode: 'ready', below: 30, already: false, expires: new Date(NOW + 12 * HOUR).toISOString() } });
  expect((await call('GET')).body.alerts).toEqual([made.body]);
  expect((await call('GET', '/alerts', { token: YOU })).body.alerts).toEqual([]);
  expect((await call('DELETE', `/alerts/${made.body.id}`, { token: YOU })).status).toBe(404);
  expect((await call('DELETE', `/alerts/${made.body.id}`)).status).toBe(204);
  expect(count()).toBe(0);
});

test.each([
  ['a bridge that does not exist', { bridge: 'moon' }], ['a lane that does not exist', { mode: 'boat' }], ['another language', { lang: 'fr' }],
  ['22 minutes', { below: 22 }], ['no wait at all', { below: 0 }], ['more than 3 hours', { below: 185 }], ['part of a minute', { below: 7.5 }], ['the threshold as text', { below: '30' }], ['no threshold', { below: undefined }], ['a strange replace', { replace: 7 }],
])('%s is refused', async (_, wrong) => {
  expect((await call('POST', '/alerts', { body: { ...wish, ...wrong } })).status).toBe(400);
  expect(count()).toBe(0);
});

test('any wait from 5 minutes to 3 hours works, in steps of 5, the four of version 1.0 included', async () => {
  for (const below of [5, 15, 20, 30, 45, 60, 95, 180]) {
    const made = await call('POST', '/alerts', { body: { ...wish, below } });
    expect(made).toMatchObject({ status: 201, body: { below } });
    await call('DELETE', `/alerts/${made.body.id}`);
  }
});

test('bad bodies, tokens, addresses and methods are refused', async () => {
  const post = (body, headers = {}) => alertsApi(new Request('https://x.dev/alerts', { method: 'POST', headers: { authorization: `Bearer ${ME}`, ...headers }, body }), env, NOW);
  expect((await post('{')).status).toBe(400);
  expect((await post('null')).status).toBe(400);
  expect((await post(JSON.stringify({ ...wish, x: 'x'.repeat(2000) }), { 'content-length': '2100' })).status).toBe(400);
  for (const token of [null, 'hello', `${ME} OR 1=1`]) expect((await call('GET', '/alerts', { token })).status).toBe(401);
  expect((await call('PUT')).status).toBe(405);
  expect((await call('GET', '/alerts/some-id')).status).toBe(405);
  expect((await call('DELETE', '/alerts/a/b')).status).toBe(404);
});

test('a second alert is refused, even when two arrive at once, unless it replaces the first', async () => {
  const both = await Promise.all([call('POST', '/alerts', { body: wish }), call('POST', '/alerts', { body: { ...wish, below: 45 } })]);
  expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
  const first = both.find((r) => r.status === 201).body, refused = both.find((r) => r.status === 409).body;
  expect(refused).toEqual({ error: 'limit', alerts: [first] });
  expect((await call('POST', '/alerts', { body: { ...wish, below: 60, replace: 'not-mine' } })).status).toBe(409);
  const swapped = await call('POST', '/alerts', { body: { ...wish, bridge: 'pdn', below: 60, replace: first.id } });
  expect(swapped.status).toBe(201);
  expect((await call('GET')).body.alerts).toEqual([swapped.body]);
  expect((await call('POST', '/alerts', { token: YOU, body: wish })).status).toBe(201); // another phone is another matter
});

test('replacing cannot remove somebody else’s alert', async () => {
  const yours = (await call('POST', '/alerts', { token: YOU, body: wish })).body;
  await call('POST', '/alerts', { body: { ...wish, replace: yours.id } });
  expect((await call('GET', '/alerts', { token: YOU })).body.alerts).toHaveLength(1);
});

test('too many requests are refused, by token and by address', async () => {
  env.BY_TOKEN = counter(1);
  expect([(await call('GET')).status, (await call('GET')).status, (await call('GET', '/alerts', { token: YOU })).status]).toEqual([200, 429, 200]);
  env.BY_TOKEN = counter(100); env.BY_ADDRESS = counter(1);
  expect([(await call('GET')).status, (await call('GET', '/alerts', { token: YOU })).status]).toEqual([200, 429]);
});

test('it fires once, at or below the threshold, in the person’s words and El Paso time', async () => {
  await call('POST', '/alerts', { body: wish });
  await checkAlerts(env, reading(31), seenAt835, NOW);
  expect(sends).toHaveLength(0);
  expect(await checkAlerts(env, reading(30), seenAt835, NOW)).toBe('1 of 1 alerts sent');
  expect(sends[0]).toMatchObject({ path: 'send', body: [{ to: ME, title: 'Zaragoza bajó a 30 min', body: 'Ready Lane, actualizado a las 8:35 pm.', channelId: 'alerts', data: { url: '/bridge/zaragoza?lane=ready' } }] });
  expect(sends[0].headers.authorization).toBeUndefined();
  await checkAlerts(env, reading(10), seenAt835, NOW + 5 * MIN);
  expect(sends).toHaveLength(1);
  expect(count()).toBe(0);
});

test('when the wait was already low it says so instead of "dropped", and no line reads as no line', async () => {
  kv.latest = JSON.stringify(reading(25));
  expect((await call('POST', '/alerts', { body: { ...wish, lang: 'en' } })).body.already).toBe(true);
  await checkAlerts(env, reading(25), seenAt835, NOW);
  await call('POST', '/alerts', { body: wish });
  await checkAlerts(env, reading(1), seenAt835, NOW);
  expect(sends.map((s) => s.body[0].title)).toEqual(['Zaragoza is at 25 min', 'Zaragoza está sin fila']);
  expect(sends[0].body[0].body).toBe('Ready Lane, updated at 8:35 pm.');
});

test('another lane, a closed lane, an old reading or an expired alert never fires', async () => {
  await call('POST', '/alerts', { body: { ...wish, mode: 'car' } });
  await call('POST', '/alerts', { token: YOU, body: wish });
  await checkAlerts(env, reading(5, NOW - 40 * MIN, 'closed'), [], NOW);
  await checkAlerts(env, reading(5, NOW - 90 * MIN), [], NOW);
  await checkAlerts(env, reading(5, NOW + 12 * HOUR), [], NOW + 12 * HOUR);
  expect(sends).toHaveLength(0);
  expect(count()).toBe(0); // the expired ones were cleared
});

test('if the push service fails the alert waits for the next run, unless a new one took its place', async () => {
  await call('POST', '/alerts', { body: wish });
  await call('POST', '/alerts', { token: YOU, body: wish });
  const ok = reply;
  reply = () => { env.DB.db.prepare("INSERT INTO alerts VALUES ('new', ?, 'pdn', 'car', 15, 'es', 0, 1, ?)").run(YOU, NOW + HOUR); return new Response('', { status: 503 }); };
  expect(await checkAlerts(env, reading(20), [], NOW)).toBe('0 of 2 alerts sent');
  expect(env.DB.db.prepare('SELECT token, bridge FROM alerts ORDER BY token').all().map((r) => ({ ...r }))).toEqual([{ token: ME, bridge: 'zaragoza' }, { token: YOU, bridge: 'pdn' }]);
  reply = ok;
  expect(await checkAlerts(env, reading(20), [], NOW + 5 * MIN)).toBe('1 of 1 alerts sent');
});

test('more than a hundred go out in groups, with the access token when there is one', async () => {
  env.EXPO_ACCESS_TOKEN = 'test-only';
  for (let i = 0; i < 230; i += 1) await call('POST', '/alerts', { token: `ExponentPushToken[phone-number-${i}]`, body: wish }).then(() => { env.BY_ADDRESS = counter(9); });
  expect(await checkAlerts(env, reading(20), [], NOW)).toBe('230 of 230 alerts sent');
  expect(sends.map((s) => s.body.length)).toEqual([100, 100, 30]);
  expect(sends[0].headers.authorization).toBe('Bearer test-only');
});

test('receipts are read after 15 minutes; a phone no longer registered is forgotten, at once or then', async () => {
  const gone = { status: 'error', message: `"${ME}" is not registered`, details: { error: 'DeviceNotRegistered' } };
  await call('POST', '/alerts', { body: wish });
  await call('POST', '/alerts', { token: YOU, body: wish });
  reply = (path, body) => (path === 'send' ? body.map((m) => (m.to === ME ? gone : { status: 'ok', id: 'yours' })) : { yours: gone });
  await checkAlerts(env, reading(20), [], NOW);
  expect([count(), count('sent')]).toEqual([0, 1]);
  await call('POST', '/alerts', { token: YOU, body: wish });
  expect(await checkReceipts(env, NOW + 14 * MIN)).toBe('no receipts due');
  await checkReceipts(env, NOW + 15 * MIN);
  expect([count(), count('sent')]).toEqual([0, 0]);
  expect(logs.join(' ')).not.toContain('PushToken'); // tokens never reach the logs
});

test('a ticket with no receipt is kept a day at most', async () => {
  await call('POST', '/alerts', { body: wish });
  await checkAlerts(env, reading(20), [], NOW);
  reply = () => ({});
  await checkReceipts(env, NOW + HOUR);
  expect(count('sent')).toBe(1);
  await checkReceipts(env, NOW + 24 * HOUR);
  expect(count('sent')).toBe(0);
});

test('the collector fires alerts with a new reading and with an unchanged one, and works without a database', async () => {
  const push = global.fetch;
  const feed = structuredClone(fixture);
  global.fetch = jest.fn(async (url, init) => (String(url).includes('cbp.gov') ? Response.json(feed) : push(url, init)));
  jest.useFakeTimers({ now: Date.parse('2026-12-26T21:54:48.000Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'queueMicrotask'] });
  try {
    const lane = normalize(fixture, new Date().toISOString()).bridges.pdn.lanes.sentri;
    expect(lane.min).toBeLessThanOrEqual(60);
    const post = (headers = {}) => worker.fetch(new Request('https://x.dev/alerts', { method: 'POST', headers: { authorization: `Bearer ${ME}`, ...headers }, body: JSON.stringify({ ...wish, bridge: 'pdn', mode: 'sentri', below: 60 }) }), env);
    kv = {};
    expect((await post()).status).toBe(201);
    expect(await collect(env)).toMatch(/^new reading from .*, 1 of 1 alerts sent$/);
    expect((await post()).status).toBe(201);
    expect(await collect(env)).toBe('no change, 1 of 1 alerts sent');
    // Past KV's daily allowance its writes are refused; alerts still go out.
    const { put } = env.DATA; kv = {};
    expect((await post()).status).toBe(201);
    env.DATA.put = async () => { throw new Error('limit'); };
    expect(await collect(env)).toMatch(/1 of 1 alerts sent, not saved: limit, now not saved: limit$/);
    env.DATA.put = put;
    const { DATA } = env; env = { DATA }; kv = {};
    expect((await post()).status).toBe(503);
    expect(await collect(env)).toMatch(/^new reading from .*, alerts are off$/);
    expect((await worker.fetch(new Request('https://x.dev/latest.json'), env)).status).toBe(200);
  } finally { jest.useRealTimers(); }
});
