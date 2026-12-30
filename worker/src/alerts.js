// "Tell me when Zaragoza drops below 30 minutes."
//
//   POST   /alerts        { bridge, mode, below, lang, replace? } -> the alert
//   GET    /alerts        -> { alerts: [...] }, this phone's own
//   DELETE /alerts/{id}
//
// Each call carries the phone's push token as "Authorization: Bearer <token>",
// never in the address, where it would end up in logs. The limits are enforced
// here, not in the app. After every reading, checkAlerts() sends what matches.
//
// Needs the D1 database DB and the rate limits BY_TOKEN and BY_ADDRESS. Until
// they exist the three addresses answer 503 and nothing else changes.

import { BRIDGES, MODES, laneFor } from '../../assets/logic.js';
import { OLD_AFTER_MIN, seenAt } from '../../assets/derive.js';
import { T, clock, waitWords } from '../../assets/strings.js';

const PUSH = 'https://exp.host/--/api/v2/push';
const MINUTE = 60000;
const HOUR = 60 * MINUTE;
const PER_RUN = 500; // five requests to the push service; any more wait for the next run
const TOKEN = /^Expo(nent)?PushToken\[[\w-]{8,120}\]$/;

// Any wait from 5 minutes to 3 hours, in steps of 5. Version 1.0 offers four of them.
const FREE = { alerts: 1, hours: 12, below: { least: 5, most: 180, step: 5 } };
// What a phone may hold. Plus (1.1) reads the phone's subscription here.
const limitsFor = async () => FREE;

const enabled = (env) => Boolean(env.DB && env.BY_TOKEN && env.BY_ADDRESS);

const answer = (status, body) => new Response(body === undefined ? null : JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});
const refuse = (status, error, more) => answer(status, { error, ...more });

const shown = (a) => ({ id: a.id, bridge: a.bridge, mode: a.mode, below: a.below, already: Boolean(a.already), expires: new Date(a.expires).toISOString() });

const active = async (env, token, now) => (await env.DB.prepare('SELECT * FROM alerts WHERE token = ? AND expires > ? ORDER BY created').bind(token, now).all()).results;

// The count is part of the insert, so two requests at once cannot both get in.
const insert = (env, a, most, now) => env.DB.prepare(
  `INSERT INTO alerts (id, token, bridge, mode, below, lang, already, created, expires)
   SELECT ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM alerts WHERE token = ? AND expires > ?) < ?`,
).bind(a.id, a.token, a.bridge, a.mode, a.below, a.lang, a.already, a.created, a.expires, a.token, now, most);

// A lane's wait and when it was seen, or null if it is closed or too old to act on.
function waitNow(latest, recent, bridge, mode, now) {
  const lane = laneFor(latest && latest.bridges ? latest.bridges[bridge] : null, mode);
  if (lane.state !== 'open' || !lane.at) return null;
  const seen = seenAt(recent, lane.at);
  return now - Date.parse(seen) < OLD_AFTER_MIN * MINUTE ? { min: lane.min, seen } : null;
}

async function create(request, env, token, now) {
  let a = null;
  if (!(Number(request.headers.get('content-length')) > 1000)) a = await request.json().catch(() => null);
  if (!a || typeof a !== 'object') return refuse(400, 'body');
  if (!BRIDGES.some((b) => b.id === a.bridge)) return refuse(400, 'bridge');
  if (!MODES.includes(a.mode)) return refuse(400, 'mode');
  if (a.lang !== 'es' && a.lang !== 'en') return refuse(400, 'lang');
  if (a.replace !== undefined && typeof a.replace !== 'string') return refuse(400, 'replace');
  const limits = await limitsFor(env, token);
  const { least, most, step } = limits.below;
  if (!Number.isInteger(a.below) || a.below < least || a.below > most || a.below % step) return refuse(400, 'below');

  const [latest, recent] = (await Promise.all([env.DATA.get('latest'), env.DATA.get('recent')])).map((v) => JSON.parse(v || 'null'));
  const wait = waitNow(latest, recent || [], a.bridge, a.mode, now);
  const alert = {
    id: crypto.randomUUID(), token, bridge: a.bridge, mode: a.mode, below: a.below, lang: a.lang,
    already: wait && wait.min <= a.below ? 1 : 0, created: now, expires: now + limits.hours * HOUR,
  };
  const steps = [insert(env, alert, limits.alerts, now)];
  if (a.replace) steps.unshift(env.DB.prepare('DELETE FROM alerts WHERE id = ? AND token = ?').bind(a.replace, token));
  const done = await env.DB.batch(steps);
  if (!done[done.length - 1].meta.changes) return refuse(409, 'limit', { alerts: (await active(env, token, now)).map(shown) });
  return answer(201, shown(alert));
}

export async function alertsApi(request, env, now = Date.now()) {
  if (!enabled(env)) return refuse(503, 'alerts are off');
  const [, , id, extra] = new URL(request.url).pathname.split('/');
  const wanted = id ? 'DELETE' : request.method === 'POST' ? 'POST' : 'GET';
  if (extra !== undefined) return refuse(404, 'not found');
  if (request.method !== wanted) return refuse(405, 'method');

  const address = request.headers.get('cf-connecting-ip') || 'unknown';
  if (!(await env.BY_ADDRESS.limit({ key: address })).success) return refuse(429, 'slow down');
  const token = (request.headers.get('authorization') || '').replace(/^Bearer /, '');
  if (!TOKEN.test(token)) return refuse(401, 'token');
  if (!(await env.BY_TOKEN.limit({ key: token })).success) return refuse(429, 'slow down');

  if (wanted === 'POST') return create(request, env, token, now);
  if (wanted === 'GET') return answer(200, { alerts: (await active(env, token, now)).map(shown) });
  const gone = await env.DB.prepare('DELETE FROM alerts WHERE id = ? AND token = ?').bind(id, token).run();
  return gone.meta.changes ? answer(204) : refuse(404, 'not found');
}

function message(a, { min, seen }) {
  const t = T[a.lang];
  const name = BRIDGES.find((b) => b.id === a.bridge).name[a.lang];
  const title = min <= 2 ? t.pushNoLine(name) : (a.already ? t.pushIs : t.pushFell)(name, waitWords(min, a.lang));
  return {
    to: a.token, title, body: t.pushBody(t.mode[a.mode], clock(seen, a.lang)),
    data: { url: `/bridge/${a.bridge}?lane=${a.mode}` },
    sound: 'default', priority: 'high', channelId: 'alerts',
    ttl: 3600, // an hour late, the wait is no longer this
  };
}

// Errors are logged by code only: the service's own messages contain the token.
async function push(env, path, body) {
  const res = await fetch(`${PUSH}/${path}`, {
    method: 'POST',
    headers: {
      accept: 'application/json', 'content-type': 'application/json',
      ...(env.EXPO_ACCESS_TOKEN ? { authorization: `Bearer ${env.EXPO_ACCESS_TOKEN}` } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`push service answered ${res.status}`);
  const { data } = await res.json();
  if (!data) throw new Error('push service gave no data');
  return data;
}

// Phones the push service no longer knows: forget everything about them.
const forget = (env, tokens) => ['alerts', 'sent'].map((table) => env.DB.prepare(
  `DELETE FROM ${table} WHERE token IN (SELECT value FROM json_each(?))`).bind(JSON.stringify(tokens)));

const isGone = (r) => r.status === 'error' && r.details && r.details.error === 'DeviceNotRegistered';

// Runs on every collection, not only on a new reading, so an alert set when the
// wait is already low enough is answered within five minutes.
export async function checkAlerts(env, latest, recent, now = Date.now()) {
  if (!enabled(env)) return 'alerts are off';
  const waits = {};
  const open = [];
  for (const { id: bridge } of BRIDGES) {
    for (const mode of MODES) {
      const wait = waitNow(latest, recent, bridge, mode, now);
      if (wait) { waits[`${bridge}.${mode}`] = wait; open.push({ bridge, mode, min: wait.min }); }
    }
  }
  // Taking the alerts out before sending is what makes each one fire once.
  const [, taken] = await env.DB.batch([
    env.DB.prepare('DELETE FROM alerts WHERE expires <= ?').bind(now),
    env.DB.prepare(
      `DELETE FROM alerts WHERE id IN (
         SELECT a.id FROM alerts a JOIN json_each(?) w
           ON a.bridge = json_extract(w.value, '$.bridge') AND a.mode = json_extract(w.value, '$.mode')
             AND a.below >= json_extract(w.value, '$.min')
         ORDER BY a.created LIMIT ${PER_RUN})
       RETURNING *`,
    ).bind(JSON.stringify(open)),
  ]);

  let sent = 0;
  for (let i = 0; i < taken.results.length; i += 100) {
    const group = taken.results.slice(i, i + 100);
    let tickets = null;
    try {
      tickets = await push(env, 'send', group.map((a) => message(a, waits[`${a.bridge}.${a.mode}`])));
    } catch (e) { console.log(`alerts not sent: ${e.message}`); }
    const steps = [];
    const gone = [];
    group.forEach((a, n) => {
      const ticket = tickets && tickets[n];
      if (ticket && ticket.status === 'ok') {
        sent += 1;
        steps.push(env.DB.prepare('INSERT OR IGNORE INTO sent (ticket, token, at) VALUES (?, ?, ?)').bind(ticket.id, a.token, now));
      } else if (ticket && isGone(ticket)) gone.push(a.token);
      else {
        if (ticket) console.log(`alert not sent: ${(ticket.details && ticket.details.error) || 'unknown'}`);
        steps.push(insert(env, a, FREE.alerts, now)); // back in line for the next run, unless a new one took its place
      }
    });
    if (gone.length) steps.push(...forget(env, gone));
    await env.DB.batch(steps);
  }
  return `${sent} of ${taken.results.length} alerts sent`;
}

// A quarter of an hour after sending, the service knows whether each phone was
// reached. Its answers last a day; so do ours, at most.
export async function checkReceipts(env, now = Date.now()) {
  if (!enabled(env)) return 'alerts are off';
  await env.DB.prepare('DELETE FROM sent WHERE at <= ?').bind(now - 24 * HOUR).run();
  const { results } = await env.DB.prepare('SELECT ticket, token FROM sent WHERE at <= ? ORDER BY at LIMIT 1000').bind(now - 15 * MINUTE).all();
  if (!results.length) return 'no receipts due';
  const receipts = await push(env, 'getReceipts', { ids: results.map((r) => r.ticket) });
  const known = results.filter((r) => receipts[r.ticket]);
  for (const r of known) {
    const { status, details } = receipts[r.ticket];
    if (status === 'error') console.log(`alert not delivered: ${(details && details.error) || 'unknown'}`);
  }
  const gone = known.filter((r) => isGone(receipts[r.ticket])).map((r) => r.token);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sent WHERE ticket IN (SELECT value FROM json_each(?))').bind(JSON.stringify(known.map((r) => r.ticket))),
    ...(gone.length ? forget(env, gone) : []),
  ]);
  return `${known.length} receipts read`;
}
