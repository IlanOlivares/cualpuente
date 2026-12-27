// Cloudflare Worker for cualpuente.com.
//
// On a timer it reads CBP's wait times and keeps the latest reading and a short
// history, so the site's trend arrow and chart always have data. If a TomTom
// key is set, it also measures the real drive from each part of Juárez to each
// bridge, with live traffic.
//
// It answers five addresses, all readable from the site:
//   /latest.json   the newest reading
//   /recent.json   the last 60 distinct readings
//   /drive.json    drive minutes, { at, minutes: { originId: { bridgeId: min } } }
//   /typical.json  the usual wait by hour, from the last four weeks
//   /notices.json  CBP's notices with a Spanish translation
//
// It also keeps the app's alerts and sends them: see alerts.js.
//
// Readings live in one KV namespace bound as DATA. See worker/README.md to deploy.

import { SOURCE, normalize, historyLine } from '../../assets/normalize.js';
import { BRIDGES, ORIGINS } from '../../assets/logic.js';
import { alertsApi, checkAlerts, checkReceipts } from './alerts.js';

const KEEP = 60;
const TZ = 'America/Denver';
const TYPICAL_DAYS = 28;
const DRIVE_EVERY_MIN = 15; // 4 origins x 5 bridges x 96 runs = 1,920 calls a day

async function collect(env) {
  const res = await fetch(SOURCE, {
    headers: { accept: 'application/json', 'user-agent': 'cualpuente.com wait-time collector' },
  });
  if (!res.ok) throw new Error(`CBP answered ${res.status}`);
  const latest = normalize(await res.json());
  if (!Object.keys(latest.bridges).length) throw new Error('CBP response had none of the El Paso crossings');

  await translateNotices(env, latest).catch((e) => console.log(`notices failed: ${e.message}`));

  // Write only when the reading itself changed, to stay well inside KV's free writes.
  const line = historyLine(latest);
  const key = JSON.stringify(line);
  const recent = JSON.parse(await env.DATA.get('recent') || '[]');
  const alerts = () => checkAlerts(env, latest, recent).catch((e) => `alerts failed: ${e.message}`);
  if (!line.at || key === await env.DATA.get('last')) return `no change, ${await alerts()}`;

  recent.push({ t: latest.fetched, ...line }); // t: when we saw it; CBP's own stamp is always on the hour
  const day = latest.fetched.slice(0, 10);
  const today = JSON.parse(await env.DATA.get(`day:${day}`) || '[]');
  today.push({ t: latest.fetched, ...line });
  await Promise.all([
    env.DATA.put('latest', JSON.stringify(latest)),
    env.DATA.put('recent', JSON.stringify(recent.slice(-KEEP))),
    env.DATA.put(`day:${day}`, JSON.stringify(today)),
    env.DATA.put('last', key),
  ]);
  return `new reading from ${line.at}, ${await alerts()}`;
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

// The usual wait for each hour of a weekday, a Saturday and a Sunday: the
// median of what was showing at half past each hour over the last four weeks.
function typicalFrom(entries, now = Date.now()) {
  const list = entries.filter((e) => e && e.t && e.b).map((e) => ({ ms: new Date(e.t).getTime(), b: e.b })).sort((a, b) => a.ms - b.ms);
  const kinds = { wk: {}, sat: {}, sun: {} };
  const dates = { wk: new Set(), sat: new Set(), sun: new Set() };
  if (list.length) {
    let i = 0;
    const first = Math.ceil((list[0].ms - 1800000) / 3600000) * 3600000 + 1800000;
    for (let at = first; at <= Math.min(now, list[list.length - 1].ms + 3600000); at += 3600000) {
      while (i + 1 < list.length && list[i + 1].ms <= at) i += 1;
      if (list[i].ms > at || at - list[i].ms > 3 * 3600000) continue; // a gap in the record
      const { kind, hour, date } = local(at);
      dates[kind].add(date);
      for (const [id, lanes] of Object.entries(list[i].b)) {
        for (const [mode, min] of Object.entries(lanes)) {
          if (min === null) continue;
          (((kinds[kind][id] ||= {})[mode] ||= Array.from({ length: 24 }, () => []))[hour]).push(min);
        }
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

async function typical(env) {
  const keys = Array.from({ length: TYPICAL_DAYS + 1 }, (_, i) => `day:${new Date(Date.now() - i * 86400000).toISOString().slice(0, 10)}`);
  const days = await Promise.all(keys.map((k) => env.DATA.get(k)));
  const entries = days.flatMap((d) => (d ? JSON.parse(d) : []));
  await env.DATA.put('typical', JSON.stringify(typicalFrom(entries)));
  return `typical day updated from ${entries.length} readings`;
}

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// TomTom's free plan allows five requests a second, so each area's five routes
// go out together and the next area waits a moment.
async function driveOne(env, from, to, again = true) {
  const url = `https://api.tomtom.com/routing/1/calculateRoute/${from.lat},${from.lng}:${to.lat},${to.lng}/json`
    + `?traffic=true&routeType=fastest&travelMode=car&key=${env.TOMTOM_KEY}`;
  const res = await fetch(url);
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

const FILES = { '/latest.json': 'latest', '/recent.json': 'recent', '/drive.json': 'drive', '/typical.json': 'typical', '/notices.json': 'notices' };

export default {
  async scheduled(event, env, ctx) {
    const minute = new Date(event.scheduledTime).getUTCMinutes();
    const jobs = [collect(env)];
    if (minute % DRIVE_EVERY_MIN === 0) jobs.push(drive(env));
    if (minute === 10) jobs.push(typical(env)); // hourly, off the busy minute
    jobs.push(checkReceipts(env));
    const done = await Promise.allSettled(jobs);
    done.forEach((d) => console.log(d.status === 'fulfilled' ? d.value : `failed: ${d.reason.message}`));
  },

  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/alerts' || pathname.startsWith('/alerts/')) return alertsApi(request, env);
    const key = FILES[pathname];
    const headers = { 'access-control-allow-origin': '*', 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60' };
    if (!key) return new Response('{"error":"not found"}', { status: 404, headers });
    const body = await env.DATA.get(key);
    return body ? new Response(body, { headers }) : new Response('{"error":"nothing yet"}', { status: 404, headers });
  },
};

export { collect, drive, typicalFrom };
