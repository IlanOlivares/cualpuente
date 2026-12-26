// Fetches CBP's public border wait times, keeps the El Paso–Juárez crossings,
// and writes a small latest.json, a short recent.json and an append-only history file.
//
//   node scripts/collect.mjs <outDir>            live fetch
//   node scripts/collect.mjs <outDir> <file>     read a saved CBP response instead
//
// No dependencies. Node 20+.

import { readFile, writeFile, appendFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SOURCE = 'https://bwt.cbp.gov/api/waittimes';

// CBP port number -> our id. West to east.
export const PORTS = {
  '240801': 'santa-teresa',
  '240202': 'pdn',
  '240204': 'stanton',
  '240201': 'bota',
  '240203': 'zaragoza',
};

const TZ_OFFSET = { MST: -7, MDT: -6, CST: -6, CDT: -5, PST: -8, PDT: -7, EST: -5, EDT: -4 };

// "At 2:00 pm MST" on "12/26/2026" -> ISO string in UTC, or null.
export function parseUpdateTime(updateTime, date, fetched) {
  if (!updateTime || !date) return null;
  const m = /at\s+(noon|midnight|(\d{1,2})(?::(\d{2}))?\s*(am|pm))\s+([A-Z]{3})/i.exec(updateTime);
  if (!m) return null;
  let hour, minute = 0;
  if (/noon/i.test(m[1])) hour = 12;
  else if (/midnight/i.test(m[1])) hour = 0;
  else {
    hour = Number(m[2]) % 12;
    minute = Number(m[3] || 0);
    if (/pm/i.test(m[4])) hour += 12;
  }
  const offset = TZ_OFFSET[m[5].toUpperCase()];
  if (offset === undefined) return null;
  const [mo, d, y] = date.split('/').map(Number);
  let t = Date.UTC(y, mo - 1, d, hour - offset, minute);
  // A reading stamped "11:00 pm" and fetched just after midnight belongs to yesterday.
  const now = new Date(fetched).getTime();
  if (t - now > 10 * 60 * 1000) t -= 24 * 60 * 60 * 1000;
  return new Date(t).toISOString();
}

function lane(raw, date, fetched) {
  if (!raw) return { state: 'na' };
  const status = String(raw.operational_status || '').toLowerCase();
  if (status.includes('closed')) return { state: 'closed' };
  if (status.includes('pending')) return { state: 'pending' };
  if (raw.delay_minutes === '' || raw.delay_minutes == null || Number.isNaN(Number(raw.delay_minutes))) {
    return { state: 'na' };
  }
  return {
    state: 'open',
    min: Number(raw.delay_minutes),
    open: raw.lanes_open === '' ? null : Number(raw.lanes_open),
    at: parseUpdateTime(raw.update_time, date, fetched),
  };
}

export function normalize(ports, fetched = new Date().toISOString()) {
  const bridges = {};
  for (const p of ports) {
    const id = PORTS[p.port_number];
    if (!id) continue;
    const car = p.passenger_vehicle_lanes || {};
    const ped = p.pedestrian_lanes || {};
    bridges[id] = {
      port: p.port_number,
      status: p.port_status || '',
      hours: p.hours || '',
      notice: String(p.construction_notice || '').replace(/\s+/g, ' ').trim(),
      lanes: {
        car: lane(car.standard_lanes, p.date, fetched),
        ready: lane(car.ready_lanes, p.date, fetched),
        sentri: lane(car.NEXUS_SENTRI_lanes, p.date, fetched),
        walk: lane(ped.standard_lanes, p.date, fetched),
        walkReady: lane(ped.ready_lanes, p.date, fetched),
      },
    };
  }
  return { fetched, source: SOURCE, bridges };
}

// One compact line per distinct reading: minutes by bridge and lane, null when not open.
export function historyLine(latest) {
  const b = {};
  let at = null;
  for (const [id, bridge] of Object.entries(latest.bridges)) {
    b[id] = {};
    for (const [k, l] of Object.entries(bridge.lanes)) {
      b[id][k] = l.state === 'open' ? l.min : null;
      if (l.at && (!at || l.at > at)) at = l.at;
    }
  }
  return { at, b };
}

async function main() {
  const [outDir, fixture] = process.argv.slice(2);
  if (!outDir) throw new Error('Usage: node scripts/collect.mjs <outDir> [savedResponse.json]');

  let ports;
  if (fixture) {
    ports = JSON.parse(await readFile(fixture, 'utf8'));
  } else {
    const res = await fetch(SOURCE, {
      headers: { accept: 'application/json', 'user-agent': 'cualpuente.com wait-time collector' },
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) throw new Error(`CBP answered ${res.status}`);
    ports = await res.json();
  }

  const latest = normalize(ports);
  const found = Object.keys(latest.bridges).length;
  if (found === 0) throw new Error('CBP response had none of the El Paso crossings');

  await mkdir(path.join(outDir, 'history'), { recursive: true });
  await writeFile(path.join(outDir, 'latest.json'), JSON.stringify(latest) + '\n');

  // Append to history only when the reading itself changed.
  const line = historyLine(latest);
  const key = JSON.stringify(line);
  const keyFile = path.join(outDir, 'history', '.last');
  const previous = existsSync(keyFile) ? await readFile(keyFile, 'utf8') : '';
  if (key !== previous && line.at) {
    const month = latest.fetched.slice(0, 7);
    await appendFile(path.join(outDir, 'history', `${month}.ndjson`), JSON.stringify({ t: latest.fetched, ...line }) + '\n');
    await writeFile(keyFile, key);

    // The last couple of days of readings, small enough for the site to load:
    // it draws today's line and the trend from this.
    const recentFile = path.join(outDir, 'recent.json');
    let recent = [];
    try { recent = JSON.parse(await readFile(recentFile, 'utf8')); } catch { /* first run */ }
    recent.push(line);
    await writeFile(recentFile, JSON.stringify(recent.slice(-60)) + '\n');
    console.log(`New reading from ${line.at} for ${found} crossings`);
  } else {
    console.log(`No change (${found} crossings)`);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main().catch((err) => { console.error(err.message); process.exit(1); });
}
