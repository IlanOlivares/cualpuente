// What the readings mean beyond the ranking: the trend, when a reading was
// first seen, the usual day, and the shape of the chart. No DOM.

import { hasLane } from './normalize.js';
import { TZ } from './strings.js';

// A reading older than this is stale, and says so.
export const OLD_AFTER_MIN = 90;

// Bridges with an official live camera. The server forwards /camera/{id} to the
// video of the moment: see worker/src/cameras.js.
export const CAMERAS = ['pdn', 'stanton', 'bota', 'zaragoza'];

const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: TZ });
const dayKey = (iso) => dayFormat.format(new Date(iso));

// A bridge's wait in one past reading, for one lane.
export function pastWait(entry, id, mode) {
  const b = entry && entry.b && entry.b[id];
  if (!b || !hasLane(id, mode)) return null;
  if (mode === 'walk') return b.walk ?? b.walkReady ?? null;
  return b[mode] ?? null;
}

// Change over the past hour for one bridge, in minutes, or null if unknown.
export function hourChange(recent, id, mode, at, min) {
  if (!at || min === null) return null;
  const now = new Date(at).getTime();
  const before = recent
    .map((r) => ({ gap: (now - new Date(r.at).getTime()) / 60000, v: pastWait(r, id, mode) }))
    .filter((r) => r.v !== null && r.gap >= 40 && r.gap <= 100)
    .sort((a, b) => Math.abs(a.gap - 60) - Math.abs(b.gap - 60))[0];
  return before ? min - before.v : null;
}

// CBP stamps every reading on the hour, even when the number changed at twenty
// past, or posted early. The collector notes when it first saw each change; use
// that when it fits.
export function seenAt(recent, at) {
  const last = recent[recent.length - 1];
  if (!at || !last || !last.t) return at;
  const gap = (new Date(last.t).getTime() - new Date(at).getTime()) / 60000;
  return Math.abs(gap) < 75 ? last.t : at;
}

export const hasGaps = (data) => Object.values(data.bridges).some((b) => Object.values(b.lanes).some((l) => l.state === 'pending'));

// CBP sometimes blanks a whole bridge to "Update Pending" for an hour or more.
// Its last reading then stands in until it is too old, marked `held`, and `at`
// becomes when that bridge's numbers were first seen: shown as is, never
// through seenAt(). A lane that was closed in that reading stays without one.
export function hold(data, recent, now = Date.now()) {
  if (!data || !recent.length || !hasGaps(data)) return data;
  const bridges = { ...data.bridges };
  for (const [id, bridge] of Object.entries(data.bridges)) {
    if (!Object.values(bridge.lanes).some((l) => l.state === 'pending')) continue;
    const of = (r) => Object.fromEntries(Object.entries((r.b && r.b[id]) || {}).filter(([k]) => hasLane(id, k)));
    let i = recent.length - 1;
    while (i >= 0 && !Object.values(of(recent[i])).some((v) => v !== null)) i -= 1;
    if (i < 0) continue;
    // Entries are saved when any bridge changes, so go back to this one's own.
    const stamp = (r) => (r.s && r.s[id]) || r.at;
    const same = (r) => stamp(r) === stamp(recent[i]) && Object.keys(of(recent[i])).every((k) => of(r)[k] === of(recent[i])[k]);
    while (i > 0 && same(recent[i - 1])) i -= 1;
    const at = seenAt([recent[i]], stamp(recent[i]));
    if (now - new Date(at).getTime() >= OLD_AFTER_MIN * 60000) continue;
    bridges[id] = {
      ...bridge,
      lanes: Object.fromEntries(Object.entries(bridge.lanes).map(([k, l]) => {
        const min = of(recent[i])[k] ?? null;
        return [k, l.state === 'pending' && min !== null ? { state: 'open', min, open: null, at, held: true } : l];
      })),
    };
  }
  return { ...data, bridges };
}

const localClock = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
export function localTime(ms) {
  const p = Object.fromEntries(localClock.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { kind: p.weekday === 'Sat' ? 'sat' : p.weekday === 'Sun' ? 'sun' : 'wk', h: (Number(p.hour) % 24) + Number(p.minute) / 60 };
}

// The usual wait through a day like today for one bridge, hour by hour, once
// the collector has seen at least three such days. Null until then.
export function usual(typical, id, mode, now = Date.now()) {
  if (!typical) return null;
  const { kind, h } = localTime(now);
  if (((typical.days || {})[kind] || 0) < 3) return null;
  const lanes = ((typical.kinds || {})[kind] || {})[id];
  if (!lanes) return null;
  const list = mode === 'walk' ? (lanes.walk || lanes.walkReady) : lanes[mode];
  if (!list || list.filter((v) => v !== null).length < 12) return null;
  return { kind, list, hour: Math.floor(h) };
}

// The calmest hour still ahead today, if it is worth waiting for: { h, v } or null.
export function easesAt(norm, min) {
  let eases = null;
  if (norm && min !== null) {
    for (let h = norm.hour + 1; h < 24; h += 1) {
      const v = norm.list[h];
      if (v !== null && v <= min - 15 && (!eases || v < eases.v)) eases = { h, v };
    }
  }
  return eases;
}

// A smooth line through the points that never swings past them (a monotone
// cubic), so a jump between two readings reads as a slope, not a spike.
export function smooth(pts) {
  const p = pts.filter((q, i) => i === pts.length - 1 || pts[i + 1][0] - q[0] > 0.5);
  const n = p.length;
  if (n < 3) return p.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('');
  const dx = [], slope = [], m = [];
  for (let i = 0; i < n - 1; i += 1) { dx[i] = p[i + 1][0] - p[i][0]; slope[i] = (p[i + 1][1] - p[i][1]) / dx[i]; }
  m[0] = slope[0]; m[n - 1] = slope[n - 2];
  for (let i = 1; i < n - 1; i += 1) {
    m[i] = slope[i - 1] * slope[i] <= 0 ? 0
      : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / slope[i - 1] + (dx[i] + 2 * dx[i - 1]) / slope[i]);
  }
  let d = `M${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i += 1) {
    const h = dx[i] / 3;
    d += `C${(p[i][0] + h).toFixed(1)} ${(p[i][1] + m[i] * h).toFixed(1)} ${(p[i + 1][0] - h).toFixed(1)} ${(p[i + 1][1] - m[i + 1] * h).toFixed(1)} ${p[i + 1][0].toFixed(1)} ${p[i + 1][1].toFixed(1)}`;
  }
  return d;
}

// The chart's scale ends on a round figure, so the guide lines read as plain times.
export function chartMax(peak) {
  const step = peak <= 30 ? 15 : peak <= 60 ? 30 : peak <= 180 ? 60 : 120;
  return Math.max(2 * step, Math.ceil(peak / step) * step);
}

// Everything needed to draw today's chart for one bridge, in a 342 x 132 box,
// or null when there is too little to show. `norm` is the usual day, if known.
export function chartShape(recent, id, mode, norm) {
  const latestAt = recent.length ? recent[recent.length - 1].at : null;
  const points = latestAt ? recent
    .filter((r) => dayKey(r.at) === dayKey(latestAt))
    .map((r) => ({ at: new Date(r.t || r.at).getTime(), v: pastWait(r, id, mode) }))
    .filter((p) => p.v !== null) : [];
  if (points.length < 3 && !norm) return null;

  const width = 342, height = 132, top = 14, base = 120;
  const t0 = points.length ? points[0].at : 0, t1 = points.length ? points[points.length - 1].at : 0;
  // With a usual day to compare against, the chart spans the whole day, so the
  // faint line also shows what tends to come next. Without one, it spans today's readings.
  const x = norm ? (ms) => (localTime(ms).h / 24) * width : (ms) => ((ms - t0) / (t1 - t0 || 1)) * width;
  const max = chartMax(Math.max(0, ...points.map((p) => p.v), ...(norm ? norm.list.filter((v) => v !== null) : [])));
  const y = (v) => base - (v / max) * (base - top);
  const drawn = points.map((p) => ({ ...p, x: x(p.at), y: y(p.v) }));

  let usualLine = null;
  if (norm) {
    // Closed hours break the line into runs; each run is smoothed on its own.
    const runs = [[]];
    norm.list.forEach((v, h) => { if (v === null) runs.push([]); else runs[runs.length - 1].push([((h + 0.5) / 24) * width, y(v)]); });
    usualLine = runs.filter((r) => r.length > 1).map(smooth).join('');
  }
  return {
    width, height, base,
    guides: [max, max / 2].map((v) => ({ v, y: y(v) })),
    usual: usualLine,
    line: drawn.length > 1 ? smooth(drawn.map((p) => [p.x, p.y])) : null,
    first: drawn[0] || null,
    last: drawn[drawn.length - 1] || null,
  };
}
