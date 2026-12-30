// Turns CBP's wait-time feed into the small shape the site uses.
// Shared by the page (which reads CBP directly) and the collector.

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
  // One stamped a little ahead does not: CBP posts some of them early.
  const now = new Date(fetched).getTime();
  if (t - now > 12 * 60 * 60 * 1000) t -= 24 * 60 * 60 * 1000;
  // "Midnight" posted early, late in the evening, is the one about to come.
  else if (hour === 0 && minute === 0 && now - t > 23 * 60 * 60 * 1000 && now - t < 24 * 60 * 60 * 1000) t += 24 * 60 * 60 * 1000;
  return new Date(t).toISOString();
}

function lane(raw, date, fetched, shut) {
  if (!raw) return { state: 'na' };
  const status = String(raw.operational_status || '').toLowerCase();
  if (status.includes('closed')) return { state: 'closed' };
  // After hours CBP marks the bridge closed but its lanes only "Update Pending".
  if (status.includes('pending')) return { state: shut ? 'closed' : 'pending' };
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

// Cars go north at Stanton with SENTRI only. CBP sometimes files its reading
// under the general lane by mistake (29 Dec 2026), so no other car lane counts
// there. Nor do we guess that the number was SENTRI's: that lane has no reading.
const SENTRI_ONLY = ['stanton'];
function sentriOnly(lanes) {
  const misfiled = lanes.sentri.state !== 'open' && [lanes.car, lanes.ready].some((l) => l.state === 'open');
  return { ...lanes, car: { state: 'na' }, ready: { state: 'na' }, sentri: misfiled ? { state: 'pending' } : lanes.sentri };
}

export function normalize(ports, fetched = new Date().toISOString()) {
  const bridges = {};
  for (const p of ports) {
    const id = PORTS[p.port_number];
    if (!id) continue;
    const car = p.passenger_vehicle_lanes || {};
    const ped = p.pedestrian_lanes || {};
    const shut = /closed/i.test(p.port_status || '');
    const lanes = {
      car: lane(car.standard_lanes, p.date, fetched, shut),
      ready: lane(car.ready_lanes, p.date, fetched, shut),
      sentri: lane(car.NEXUS_SENTRI_lanes, p.date, fetched, shut),
      walk: lane(ped.standard_lanes, p.date, fetched, shut),
      walkReady: lane(ped.ready_lanes, p.date, fetched, shut),
    };
    bridges[id] = {
      port: p.port_number,
      status: p.port_status || '',
      hours: p.hours || '',
      notice: String(p.construction_notice || '').replace(/\s+/g, ' ').trim(),
      lanes: SENTRI_ONLY.includes(id) ? sentriOnly(lanes) : lanes,
    };
  }
  return { fetched, source: SOURCE, bridges };
}

// CBP's newest stamp on each bridge: { id: iso }.
export const stamps = (latest) => Object.fromEntries(Object.entries(latest.bridges)
  .map(([id, b]) => [id, Object.values(b.lanes).map((l) => l.at).filter(Boolean).sort().pop()])
  .filter(([, at]) => at));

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
