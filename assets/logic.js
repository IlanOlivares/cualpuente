// Pure decision logic. No DOM, so it can be tested with Node.

// West to east, the way the river runs through town.
export const BRIDGES = [
  { id: 'santa-teresa', lat: 31.7838, lng: -106.6793,
    name: { es: 'Santa Teresa', en: 'Santa Teresa' },
    short: { es: 'Sta. Teresa', en: 'Sta. Teresa' },
    full: { es: 'San Jerónimo – Santa Teresa', en: 'Santa Teresa – San Jerónimo' } },
  { id: 'pdn', lat: 31.7478, lng: -106.4872,
    name: { es: 'Santa Fe', en: 'Paso del Norte' },
    short: { es: 'Santa Fe', en: 'PDN' },
    full: { es: 'Paso del Norte (Santa Fe)', en: 'Paso del Norte (Santa Fe Street)' } },
  { id: 'stanton', lat: 31.7472, lng: -106.4823,
    name: { es: 'Stanton', en: 'Stanton' },
    full: { es: 'Stanton (Lerdo)', en: 'Stanton Street' } },
  { id: 'bota', lat: 31.7598, lng: -106.4513,
    name: { es: 'Libre', en: 'BOTA' },
    full: { es: 'Puente Libre (Córdova – Américas)', en: 'Bridge of the Americas' } },
  { id: 'zaragoza', lat: 31.6721, lng: -106.3357,
    name: { es: 'Zaragoza', en: 'Zaragoza' },
    full: { es: 'Zaragoza – Ysleta', en: 'Ysleta – Zaragoza' } },
];

// Starting areas in Juárez for the trip north.
export const ORIGINS = [
  { id: 'centro', lat: 31.7380, lng: -106.4870, name: { es: 'Centro', en: 'Centro' } },
  { id: 'pronaf', lat: 31.7445, lng: -106.4475, name: { es: 'Pronaf', en: 'Pronaf' } },
  { id: 'misiones', lat: 31.6935, lng: -106.4245, name: { es: 'Misiones', en: 'Misiones' } },
  { id: 'oriente', lat: 31.6550, lng: -106.3600, name: { es: 'Oriente', en: 'East side' } },
];

export const MODES = ['car', 'ready', 'sentri', 'walk'];

// Tolls on the Juárez side for the trip north, in pesos. Set by the Fideicomiso
// de Puentes Fronterizos de Chihuahua; these are the rates from 30 Nov 2026.
// The Libre and Santa Teresa charge nothing. SENTRI lanes use an annual pass.
export const TOLLS = {
  pdn: { car: 42, walk: 7 },
  zaragoza: { car: 42, walk: 10 },
  bota: { car: 0, walk: 0 },
  'santa-teresa': { car: 0, walk: 0 },
};

export function tollFor(id, mode) {
  const toll = TOLLS[id];
  if (!toll || mode === 'sentri') return null;
  return mode === 'walk' ? toll.walk : toll.car;
}

export function laneFor(bridge, mode) {
  if (!bridge) return { state: 'na' };
  const l = bridge.lanes || {};
  if (mode === 'walk') {
    if (l.walk && l.walk.state === 'open') return l.walk;
    if (l.walkReady && l.walkReady.state === 'open') return l.walkReady;
    return l.walk || { state: 'na' };
  }
  return l[mode] || { state: 'na' };
}

// Rough city drive: straight-line distance, stretched for streets, at 32 km/h.
export function driveMinutes(from, to) {
  if (!from) return 0;
  const rad = Math.PI / 180;
  const dLat = (to.lat - from.lat) * rad;
  const dLng = (to.lng - from.lng) * rad;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(from.lat * rad) * Math.cos(to.lat * rad) * Math.sin(dLng / 2) ** 2;
  const km = 6371 * 2 * Math.asin(Math.sqrt(a));
  return Math.round((km * 1.3 / 32) * 60);
}

// With no starting point we still should not send someone 25 km out of town
// to save a minute, so far-off bridges carry a small handicap in the ranking.
const MIDDLE_OF_JUAREZ = { lat: 31.70, lng: -106.43 };

// Every bridge with its wait for this lane, best first. Bridges without an
// open lane keep their west-to-east order at the end.
// `measured` is an optional table of real drive minutes, { originId: { bridgeId: min } }.
export function rank(data, mode, origin, measured) {
  const rows = BRIDGES.map((b, order) => {
    const lane = laneFor(data && data.bridges ? data.bridges[b.id] : null, mode);
    const open = lane.state === 'open';
    const known = origin && measured && measured[origin.id] ? measured[origin.id][b.id] : null;
    const drive = !origin ? 0 : Number.isFinite(known) ? known : driveMinutes(origin, b);
    const handicap = origin ? drive : driveMinutes(MIDDLE_OF_JUAREZ, b) * 0.5;
    return {
      id: b.id, order, state: lane.state,
      min: open ? lane.min : null,
      lanesOpen: open ? lane.open : null,
      at: open ? lane.at : null,
      held: open && Boolean(lane.held), // the last reading, kept while CBP shows none: see hold()
      drive,
      total: open ? lane.min + drive : null,
      score: open ? lane.min + handicap : null,
    };
  });
  return rows.sort((a, b) => {
    if (a.score === null && b.score === null) return a.order - b.order;
    if (a.score === null) return 1;
    if (b.score === null) return -1;
    return a.score - b.score || a.order - b.order;
  });
}

// Someone who keeps one bridge hears about another only when it saves this much:
// we count the drive to the bridge, not the one after it.
export const MUCH_FASTER_MIN = 30;

// The bridge to show, `best`: the top one, or the person's own (`mineId`) while
// its lane is open. Beside their own, `faster` is a bridge that saves a lot and
// `saves` how much; `shut` is their own when its lane is not open.
export function verdict(ranked, mineId) {
  const open = ranked.filter((r) => r.total !== null);
  if (!open.length) return null;
  const mine = open.find((r) => r.id === mineId);
  const best = mine || open[0];
  const next = open.find((r) => r !== best) || null;
  const saves = best.total - open[0].total;
  const faster = saves >= MUCH_FASTER_MIN ? open[0] : null;
  return {
    best, next, diff: next ? next.total - best.total : null,
    isMine: Boolean(mine), faster, saves: faster ? saves : 0,
    shut: mine ? null : ranked.find((r) => r.id === mineId) || null,
  };
}

// How the wait reads at a glance.
export function statusFor(minutes) {
  if (minutes === null || minutes === undefined) return 'none';
  if (minutes <= 20) return 'short';
  if (minutes <= 50) return 'medium';
  return 'long';
}

// Sun's elevation in degrees. Good to about a degree, which is plenty to
// tell day from night.
export function sunElevation(date, lat = 31.76, lng = -106.49) {
  const rad = Math.PI / 180;
  const d = (date.getTime() - 946728000000) / 86400000;
  const g = (357.529 + 0.98560028 * d) * rad;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const e = (23.439 - 0.00000036 * d) * rad;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = 18.697374558 + 24.06570982441908 * d;
  const ha = ((gmst * 15 + lng) * rad) - ra;
  return Math.asin(Math.sin(lat * rad) * Math.sin(dec) +
    Math.cos(lat * rad) * Math.cos(dec) * Math.cos(ha)) / rad;
}
