// Cloudflare Worker for cualpuente.com.
//
// On a timer it reads CBP's wait times and keeps the latest reading and a short
// history, so the site's trend arrow and chart always have data. If a TomTom
// key is set, it also measures the real drive from each part of Juárez to each
// bridge, with live traffic.
//
// It answers six addresses, all readable from the site:
//   /now.json      the newest reading, the history and the drive in one answer,
//                  { checked, latest, recent, drive }: the app reads this first
//   /latest.json   the newest reading
//   /recent.json   the last 60 distinct readings
//   /drive.json    drive minutes, { at, minutes: { originId: { bridgeId: min } } }
//   /typical.json  the usual wait by hour, from the last four weeks
//   /notices.json  CBP's notices with a Spanish translation
//
// It also keeps the app's alerts and sends them (alerts.js), and forwards
// /camera/{bridge} to that bridge's live video (cameras.js). At ir.cualpuente.com
// it answers the links people share (share.js); their pictures are static files.
//
// Readings live in one KV namespace bound as DATA. See worker/README.md to deploy.

import { SOURCE, hasLane, normalize, historyLine, stamps } from '../../assets/normalize.js';
import { BRIDGES, ORIGINS } from '../../assets/logic.js';
import { alertsApi, checkAlerts, checkReceipts } from './alerts.js';
import { camera } from './cameras.js';
import { share, toSite } from './share.js';
import { SHARE_HOST } from '../../assets/share.js';

const KEEP = 60;
const TZ = 'America/Denver';
const TYPICAL_DAYS = 28;

async function collect(env) {
  const res = await fetch(SOURCE, {
    headers: { accept: 'application/json', 'user-agent': 'cualpuente.com wait-time collector' },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`CBP answered ${res.status}`);
  const latest = normalize(await res.json());
  if (!Object.keys(latest.bridges).length) throw new Error('CBP response had none of the El Paso crossings');

  await translateNotices(env, latest).catch((e) => console.log(`notices failed: ${e.message}`));

  // Write only when the reading itself changed, to stay well inside KV's free writes.
  const line = historyLine(latest);
  const key = JSON.stringify(line);
  const recent = JSON.parse(await env.DATA.get('recent') || '[]');
  const fresh = line.at && key !== await env.DATA.get('last');
  // t: when we saw it; CBP's own stamp is always on the hour. s: its stamp for each bridge.
  if (fresh) recent.push({ t: latest.fetched, ...line, s: stamps(latest) });
  const now = saveNow(env, latest, recent.slice(-KEEP), fresh).then(() => '', (e) => `, now not saved: ${e.message}`);
  const alerts = () => checkAlerts(env, latest, recent).catch((e) => `alerts failed: ${e.message}`);
  if (!fresh) return `no change, ${await alerts()}${await now}`;

  const day = latest.fetched.slice(0, 10);
  const today = JSON.parse(await env.DATA.get(`day:${day}`) || '[]');
  today.push({ t: latest.fetched, ...line });
  // Alerts do not wait for the writes to work: past the day's allowance, KV refuses them.
  const saved = Promise.all([
    env.DATA.put('latest', JSON.stringify(latest)),
    env.DATA.put('recent', JSON.stringify(recent.slice(-KEEP))),
    env.DATA.put(`day:${day}`, JSON.stringify(today)),
    env.DATA.put('last', key),
  ]).then(() => '', (e) => `, not saved: ${e.message}`);
  return `new reading from ${line.at}, ${await alerts()}${await saved}${await now}`;
}

// Everything the app needs, under one key, so opening it costs one request.
// `checked` is when CBP last answered us: with it, the app can tell a quiet hour
// from a server that stopped. It is written at least every ten minutes, not on
// every run, to leave room in KV's 1,000 free writes a day.
const CHECKED_EVERY = 9 * 60000;
async function saveNow(env, latest, recent, fresh) {
  const [before, drive] = (await Promise.all([env.DATA.get('now'), env.DATA.get('drive')])).map((v) => JSON.parse(v || 'null'));
  const same = !fresh && before && JSON.stringify(before.latest.bridges) === JSON.stringify(latest.bridges);
  if (same && Date.parse(latest.fetched) - Date.parse(before.checked) < CHECKED_EVERY) return;
  await env.DATA.put('now', JSON.stringify({ checked: latest.fetched, latest, recent, drive }));
}

// CBP writes its notices in English. Keep a Spanish version of each, written by
// a language model on Cloudflare, and only translate again when the text changes.
const NOTICE_VERSION = 2; // raise to translate everything again
const NOTICE_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
const NOTICE_BRIEF = 'You translate official notices about the border bridges between Ciudad Juárez and El Paso '
  + 'into plain Mexican Spanish for people crossing from Juárez. Translate every sentence; never leave anything out and never add anything. '
  + 'Keep these as they are: PDN, BOTA, YSL, Ready Lane, SENTRI, radio stations such as AM 1620, web addresses and clock times. '
  + 'Write out abbreviated days in Spanish (Mon-FRI becomes lunes a viernes). "Passenger" lanes are for cars (vehículos particulares), '
  + '"cargo" is carga, "southbound" is hacia Juárez and "northbound" is hacia El Paso. Reply with the translation only.';

async function translateNotices(env, latest) {
  if (!env.AI) return;
  const saved = JSON.parse(await env.DATA.get('notices') || '{}');
  const next = {};
  let changed = false;
  for (const [id, bridge] of Object.entries(latest.bridges)) {
    const en = bridge.notice;
    if (!en) { if (saved[id]) changed = true; continue; }
    if (saved[id] && saved[id].en === en && saved[id].v === NOTICE_VERSION) { next[id] = saved[id]; continue; }
    changed = true; // the old translation no longer matches; show English until a new one is ready
    const out = await env.AI.run(NOTICE_MODEL, {
      messages: [{ role: 'system', content: NOTICE_BRIEF }, { role: 'user', content: en }],
      temperature: 0.1,
      max_tokens: 500,
    }).catch(() => null);
    const es = out && (typeof out.response === 'string' ? out.response : out.choices && out.choices[0] && out.choices[0].message && out.choices[0].message.content);
    if (es && es.trim()) next[id] = { en, es: es.trim(), v: NOTICE_VERSION };
  }
  if (changed) await env.DATA.put('notices', JSON.stringify(next));
}

const localParts = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', hour: 'numeric', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit' });
function local(ms) {
  const p = Object.fromEntries(localParts.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { kind: p.weekday === 'Sat' ? 'sat' : p.weekday === 'Sun' ? 'sun' : 'wk', hour: Number(p.hour) % 24, date: `${p.year}-${p.month}-${p.day}` };
}

const median = (list) => { const a = [...list].sort((x, y) => x - y); const m = a.length >> 1; return a.length % 2 ? a[m] : Math.round((a[m - 1] + a[m]) / 2); };

// The lanes that had a wait; the empty ones, most of them, are not worth keeping.
const openOnly = (b) => Object.fromEntries(Object.entries(b)
  .map(([id, lanes]) => [id, Object.fromEntries(Object.entries(lanes).filter(([, min]) => min !== null))])
  .filter(([, lanes]) => Object.keys(lanes).length));

// What was showing at half past each hour: [{ ms, kind, hour, date, b }].
function hoursFrom(entries, now) {
  const list = entries.filter((e) => e && e.t && e.b).map((e) => ({ ms: new Date(e.t).getTime(), b: e.b })).sort((a, b) => a.ms - b.ms);
  const hours = [];
  if (!list.length) return hours;
  let i = 0;
  const first = Math.ceil((list[0].ms - 1800000) / 3600000) * 3600000 + 1800000;
  for (let at = first; at <= Math.min(now, list[list.length - 1].ms + 3600000); at += 3600000) {
    while (i + 1 < list.length && list[i + 1].ms <= at) i += 1;
    if (list[i].ms > at || at - list[i].ms > 3 * 3600000) continue; // a gap in the record
    hours.push({ ms: at, ...local(at), b: openOnly(list[i].b) });
  }
  return hours;
}

// The usual wait for each hour of a weekday, a Saturday and a Sunday: the
// median of those hours over the last four weeks.
function usualFrom(hours, now) {
  const kinds = { wk: {}, sat: {}, sun: {} };
  const dates = { wk: new Set(), sat: new Set(), sun: new Set() };
  for (const { kind, hour, date, b } of hours) {
    dates[kind].add(date);
    for (const [id, lanes] of Object.entries(b)) {
      for (const [mode, min] of Object.entries(lanes)) {
        if (!hasLane(id, mode)) continue; // saved before we knew better
        (((kinds[kind][id] ||= {})[mode] ||= Array.from({ length: 24 }, () => []))[hour]).push(min);
      }
    }
  }
  for (const kind of Object.values(kinds)) {
    for (const lanes of Object.values(kind)) {
      for (const mode of Object.keys(lanes)) lanes[mode] = lanes[mode].map((v) => (v.length >= 3 ? median(v) : null));
    }
  }
  return { at: new Date(now).toISOString(), days: Object.fromEntries(Object.entries(dates).map(([k, v]) => [k, v.size])), kinds };
}
const typicalFrom = (entries, now = Date.now()) => usualFrom(hoursFrom(entries, now), now);

// Four weeks of readings are too many to go through every hour, so the hours
// already worked out are kept, and only the last two days are read again.
async function typical(env, now = Date.now()) {
  const day = (back) => new Date(now - back * 86400000).toISOString().slice(0, 10);
  const kept = JSON.parse(await env.DATA.get('hours') || 'null');
  const keys = Array.from({ length: kept ? 2 : TYPICAL_DAYS + 1 }, (_, i) => `day:${day(i)}`);
  const days = await Promise.all(keys.map((k) => env.DATA.get(k)));
  const oldest = Date.parse(day(TYPICAL_DAYS));
  const byHour = new Map((kept || []).filter((h) => h.ms >= oldest).map((h) => [h.ms, h]));
  for (const h of hoursFrom(days.flatMap((d) => (d ? JSON.parse(d) : [])), now)) byHour.set(h.ms, h);
  const hours = [...byHour.values()].sort((a, b) => a.ms - b.ms);
  await Promise.all([env.DATA.put('hours', JSON.stringify(hours)), env.DATA.put('typical', JSON.stringify(usualFrom(hours, now)))]);
  return `typical day updated from ${hours.length} hours`;
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// TomTom's free plan allows five requests a second, so each area's five routes
// go out together and the next area waits a moment.
async function driveOne(env, from, to, again = true) {
  const url = `https://api.tomtom.com/routing/1/calculateRoute/${from.lat},${from.lng}:${to.lat},${to.lng}/json`
    + `?traffic=true&routeType=fastest&travelMode=car&key=${env.TOMTOM_KEY}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (res.status === 429 && again) { await pause(1500); return driveOne(env, from, to, false); }
  if (!res.ok) throw new Error(`TomTom answered ${res.status}`);
  const seconds = (await res.json()).routes?.[0]?.summary?.travelTimeInSeconds;
  return Number.isFinite(seconds) ? Math.round(seconds / 60) : null;
}

async function drive(env) {
  if (!env.TOMTOM_KEY) return 'no traffic key';
  const minutes = {};
  for (const origin of ORIGINS) {
    if (origin !== ORIGINS[0]) await pause(1300);
    minutes[origin.id] = {};
    const results = await Promise.allSettled(BRIDGES.map((bridge) => driveOne(env, origin, bridge)));
    results.forEach((r, i) => { if (r.status === 'fulfilled' && r.value !== null) minutes[origin.id][BRIDGES[i].id] = r.value; });
  }
  if (!Object.values(minutes).some((row) => Object.keys(row).length)) throw new Error('TomTom gave no routes');
  await env.DATA.put('drive', JSON.stringify({ at: new Date().toISOString(), minutes }));
  return 'drive times updated';
}

const FILES = { '/now.json': 'now', '/latest.json': 'latest', '/recent.json': 'recent', '/drive.json': 'drive', '/typical.json': 'typical', '/notices.json': 'notices' };

// One entry for each timer in wrangler.toml.
const EVERY_5 = '*/5 * * * *';
const JOBS = {
  [EVERY_5]: [collect, (env) => checkReceipts(env)],
  '*/15 * * * *': [drive], // 4 origins x 5 bridges x 96 runs = 1,920 calls a day
  '10 * * * *': [(env) => typical(env)],
};

export default {
  async scheduled(event, env) {
    const jobs = (JOBS[event.cron] || JOBS[EVERY_5]).map((job) => job(env));
    const done = await Promise.allSettled(jobs);
    done.forEach((d) => console.log(d.status === 'fulfilled' ? d.value : `failed: ${d.reason.message}`));
  },

  async fetch(request, env) {
    const { pathname, hostname } = new URL(request.url);
    if (pathname === '/alerts' || pathname.startsWith('/alerts/')) return alertsApi(request, env);
    if (pathname.startsWith('/camera/')) return camera(pathname.slice(8));
    const key = FILES[pathname];
    const headers = { 'access-control-allow-origin': '*', 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60' };
    if (!key) {
      return await share(pathname, env)
        || (hostname === SHARE_HOST ? toSite(pathname) : new Response('{"error":"not found"}', { status: 404, headers }));
    }
    const body = await env.DATA.get(key);
    return body ? new Response(body, { headers }) : new Response('{"error":"nothing yet"}', { status: 404, headers });
  },
};

export { JOBS, collect, drive, typical, typicalFrom };
