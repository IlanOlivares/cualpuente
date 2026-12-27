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

import { SOURCE, normalize } from '../assets/normalize.js';
export { SOURCE, PORTS, parseUpdateTime, normalize } from '../assets/normalize.js';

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
