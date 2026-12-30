import { SOURCE, normalize, onlyRealLanes, type Reading } from '../shared';

export const WORKER = 'https://cualpuente.proud-base-a9ba.workers.dev';

export type Recent = { t?: string; at: string; b: Record<string, Record<string, number | null>> }[];
export type Typical = { days: Record<string, number>; kinds: Record<string, Record<string, Record<string, (number | null)[]>>> };
export type Drive = { at: string; minutes: Record<string, Record<string, number>> };
export type Notices = Record<string, { en: string; es: string }>;

async function getJSON(url: string) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 12000);
  try {
    const res = await fetch(url, { signal: stop.signal, cache: 'no-store' });
    if (!res.ok) throw new Error(String(res.status));
    return await res.json();
  } finally { clearTimeout(timer); }
}

async function fromCBP(): Promise<Reading> {
  const latest = normalize(await getJSON(SOURCE)) as Reading;
  if (!Object.keys(latest.bridges).length) throw new Error('no local crossings in the feed');
  return latest;
}

type Rest = { recent: Recent; drive: Drive | null };
type FromServer = Rest & { checked: number; reading: Reading };

async function fromServer(): Promise<FromServer> {
  const d = await getJSON(`${WORKER}/now.json`);
  if (!d?.latest?.bridges) throw new Error('no reading');
  return {
    checked: Date.parse(d.checked),
    // The numbers are as new as the server's last look at CBP, not as its last change.
    reading: { ...(onlyRealLanes(d.latest) as Reading), fetched: d.checked || d.latest.fetched },
    recent: Array.isArray(d.recent) ? d.recent : [],
    drive: d.drive?.minutes ? d.drive : null,
  };
}

const HURRY_MS = 4000; // how long our server has before CBP is asked too
// The server notes at least every ten minutes that CBP answered it. Past this, it has stopped.
const STOPPED_MS = 25 * 60000;
const running = (d: FromServer | null) => (d && Date.now() - d.checked < STOPPED_MS ? d.reading : null);

// The first of these to bring a reading, or null when none does.
const firstOf = (tries: Promise<Reading | null>[]) => new Promise<Reading | null>((done) => {
  const all = tries.map((one) => one.then((r) => { if (r) done(r); }, () => {}));
  Promise.all(all).then(() => done(null));
});

// Our server first, so a correction there reaches every phone without an update.
// CBP itself when the server is slow, silent or has stopped; then whatever the
// server has, which says how old it is. `rest` never fails: null if it can't be had.
export async function getNow(): Promise<{ reading: Reading; rest: Promise<Rest | null> }> {
  const rest = fromServer().catch(() => null);
  const soon = await Promise.race([rest, new Promise<null>((r) => setTimeout(() => r(null), HURRY_MS))]);
  const reading = running(soon) || await firstOf([fromCBP(), rest.then(running)]) || (await rest)?.reading;
  if (!reading) throw new Error('no reading');
  return { reading, rest };
}

const optional = <T,>(file: string, ok: (d: any) => boolean): Promise<T | null> => getJSON(`${WORKER}/${file}.json`).then((d) => (ok(d) ? d : null)).catch(() => null);
export const getTypical = () => optional<Typical>('typical', (d) => d && d.kinds);
// Measured drive minutes, while they are recent enough to trust.
export const minutesNow = (drive: Drive | null, now: number) => (drive && now - Date.parse(drive.at) < 45 * 60000 ? drive.minutes : null);
export const getNotices = () => optional<Notices>('notices', (d) => d && !d.error);
