// Cloudflare Worker for cualpuente.com.
//
// On a timer it reads CBP's wait times and keeps the latest reading and a short
// history, so the site's trend arrow and chart always have data. If a TomTom
// key is set, it also measures the real drive from each part of Juárez to each
// bridge, with live traffic.
//
// It answers three addresses, all readable from the site:
//   /latest.json   the newest reading
//   /recent.json   the last 60 distinct readings
//   /drive.json    drive minutes, { at, minutes: { originId: { bridgeId: min } } }
//
// Storage is one KV namespace bound as DATA. See worker/README.md to deploy.

import { SOURCE, normalize, historyLine } from '../../assets/normalize.js';
import { BRIDGES, ORIGINS } from '../../assets/logic.js';

const KEEP = 60;
const DRIVE_EVERY_MIN = 15; // 4 origins x 5 bridges x 96 runs = 1,920 calls a day

async function collect(env) {
  const res = await fetch(SOURCE, {
    headers: { accept: 'application/json', 'user-agent': 'cualpuente.com wait-time collector' },
  });
  if (!res.ok) throw new Error(`CBP answered ${res.status}`);
  const latest = normalize(await res.json());
  if (!Object.keys(latest.bridges).length) throw new Error('CBP response had none of the El Paso crossings');

  // Write only when the reading itself changed, to stay well inside KV's free writes.
  const line = historyLine(latest);
  const key = JSON.stringify(line);
  if (!line.at || key === await env.DATA.get('last')) return 'no change';

  const recent = JSON.parse(await env.DATA.get('recent') || '[]');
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
  return `new reading from ${line.at}`;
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

const FILES = { '/latest.json': 'latest', '/recent.json': 'recent', '/drive.json': 'drive' };

export default {
  async scheduled(event, env, ctx) {
    const minute = new Date(event.scheduledTime).getUTCMinutes();
    const jobs = [collect(env)];
    if (minute % DRIVE_EVERY_MIN === 0) jobs.push(drive(env));
    const done = await Promise.allSettled(jobs);
    done.forEach((d) => console.log(d.status === 'fulfilled' ? d.value : `failed: ${d.reason.message}`));
  },

  async fetch(request, env) {
    const key = FILES[new URL(request.url).pathname];
    const headers = { 'access-control-allow-origin': '*', 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60' };
    if (!key) return new Response('{"error":"not found"}', { status: 404, headers });
    const body = await env.DATA.get(key);
    return body ? new Response(body, { headers }) : new Response('{"error":"nothing yet"}', { status: 404, headers });
  },
};

export { collect, drive };
