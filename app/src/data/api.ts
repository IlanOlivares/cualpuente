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

// CBP first, the collector if CBP can't be reached.
export const getReading = (): Promise<Reading> => fromCBP().catch(async () => {
  const latest = await getJSON(`${WORKER}/latest.json`);
  if (!latest || !latest.bridges) throw new Error('no reading');
  return onlyRealLanes(latest) as Reading;
});

const optional = <T,>(file: string, ok: (d: any) => boolean): Promise<T | null> => getJSON(`${WORKER}/${file}.json`).then((d) => (ok(d) ? d : null)).catch(() => null);
export const getRecent = () => optional<Recent>('recent', Array.isArray);
export const getTypical = () => optional<Typical>('typical', (d) => d && d.kinds);
export const getDrive = () => optional<Drive>('drive', (d) => d && d.minutes);
// Measured drive minutes, while they are recent enough to trust.
export const minutesNow = (drive: Drive | null, now: number) => (drive && now - Date.parse(drive.at) < 45 * 60000 ? drive.minutes : null);
export const getNotices = () => optional<Notices>('notices', (d) => d && !d.error);
