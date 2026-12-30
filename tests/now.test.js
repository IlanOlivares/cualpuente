// Where the app gets its reading: our server first, CBP as the backup.
import fixture from '../scripts/fixtures/cbp-2026-12-26.json';
import { normalize } from '../assets/normalize.js';
import { getNow } from '../app/src/data/api';

const NOW = Date.parse('2026-12-26T22:00:00.000Z'), MIN = 60000;
const latest = normalize(fixture, '2026-12-26T21:20:00.000Z');
const server = (ago, more) => ({ checked: new Date(NOW - ago * MIN).toISOString(), latest, recent: [{ t: 'x', at: 'x', b: {} }], drive: { at: 'x', minutes: { centro: { pdn: 8 } } }, ...more });

// Each source answers after `after` ms with `body`, or fails without one.
let asked;
const set = (sources) => {
  asked = [];
  global.fetch = jest.fn((url, { signal }) => {
    const name = String(url).includes('cbp.gov') ? 'cbp' : 'server', { after = 100, body } = sources[name];
    asked.push([name, Date.now() - NOW]);
    return new Promise((ok, no) => {
      signal.addEventListener('abort', () => no(new Error('too slow')));
      setTimeout(() => ok(body ? Response.json(body) : new Response('', { status: 500 })), after);
    });
  });
};
const get = async () => {
  const result = getNow().then((r) => ({ ...r, took: Date.now() - NOW }), (e) => e);
  await jest.advanceTimersByTimeAsync(30000);
  return result;
};
beforeEach(() => jest.useFakeTimers({ now: NOW }));
afterEach(() => jest.useRealTimers());
const isCBP = (reading) => reading.fetched >= new Date(NOW).toISOString();

test('the server alone, in one request, when it is well', async () => {
  set({ server: { body: server(9) }, cbp: { body: fixture } });
  const { reading, rest, took } = await get();
  expect(asked).toEqual([['server', 0]]);
  expect(took).toBe(100);
  expect(reading.bridges).toEqual(latest.bridges);
  expect(reading.fetched).toBe(server(9).checked);
  expect(await rest).toMatchObject({ recent: [{ t: 'x' }], drive: { minutes: { centro: { pdn: 8 } } } });
});

test('CBP when the server is down, and at once', async () => {
  set({ server: {}, cbp: { body: fixture } });
  const { reading, rest, took } = await get();
  expect(isCBP(reading)).toBe(true);
  expect(took).toBe(200);
  expect(await rest).toBeNull();
});

test('CBP after four seconds when the server is slow, and its history when it comes', async () => {
  set({ server: { after: 9000, body: server(1) }, cbp: { body: fixture } });
  const { reading, rest, took } = await get();
  expect(asked).toEqual([['server', 0], ['cbp', 4000]]);
  expect(isCBP(reading)).toBe(true);
  expect(took).toBe(4100);
  expect((await rest).recent).toHaveLength(1);
});

test('a slow server still wins over a slower CBP', async () => {
  set({ server: { after: 5000, body: server(1) }, cbp: { after: 11000, body: fixture } });
  const { reading, took } = await get();
  expect(isCBP(reading)).toBe(false);
  expect(took).toBe(5000);
});

test('CBP when the server has stopped reading it', async () => {
  set({ server: { body: server(26) }, cbp: { body: fixture } });
  expect(isCBP((await get()).reading)).toBe(true);
});

test('a stopped server is better than nothing, and its age shows', async () => {
  set({ server: { body: server(200) }, cbp: {} });
  expect((await get()).reading.fetched).toBe(server(200).checked);
});

test('neither: it fails, so the saved reading stands in', async () => {
  set({ server: { after: 60000 }, cbp: { after: 60000 } });
  expect(await get()).toBeInstanceOf(Error);
});

test('an answer without the optional parts, or without a reading, breaks nothing', async () => {
  set({ server: { body: server(1, { recent: undefined, drive: undefined }) }, cbp: {} });
  expect(await (await get()).rest).toMatchObject({ recent: [], drive: null });
  set({ server: { body: { error: 'nothing yet' } }, cbp: { body: fixture } });
  expect(isCBP((await get()).reading)).toBe(true);
});
