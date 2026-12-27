import { BRIDGES, ORIGINS, MODES, rank, verdict, laneFor, statusFor, sunElevation, tollFor } from './logic.js';
import { SOURCE, normalize } from './normalize.js';

// The page reads CBP's feed directly. The collector (scripts/collect.mjs, run
// by GitHub Actions) keeps history on the repository's `data` branch, and its
// latest.json is the fallback if CBP can't be reached from the browser.
const DATA = 'https://raw.githubusercontent.com/IlanOlivares/cualpuente/data/';
// The Cloudflare Worker's address, once it is deployed (see worker/README.md).
// Empty would mean: use the files the GitHub collector writes, and estimate drives.
const WORKER = 'https://cualpuente.proud-base-a9ba.workers.dev';
const LIVE_URL = WORKER ? `${WORKER}/latest.json` : `${DATA}latest.json`;
const RECENT_URL = WORKER ? `${WORKER}/recent.json` : `${DATA}recent.json`;
const DRIVE_URL = WORKER ? `${WORKER}/drive.json` : '';
const TYPICAL_URL = WORKER ? `${WORKER}/typical.json` : '';
const NOTICES_URL = WORKER ? `${WORKER}/notices.json` : '';
const SAMPLE_URL = '/data/sample.json';
const SITE_URL = 'https://cualpuente.com/';
const TZ = 'America/Denver';
const OLD_AFTER_MIN = 90;

const params = new URLSearchParams(location.search);
// Bridges with official live cameras on the Chihuahua bridge trust's page.
const CAMERAS = ['pdn', 'stanton', 'zaragoza'];
const $ = (id) => document.getElementById(id);
const root = document.documentElement;

/* ---------- Words ---------- */

const T = {
  es: {
    title: 'Cuál puente: tiempos de espera Juárez–El Paso, ahorita',
    lead: 'Ahorita, cruza por',
    looking: 'Buscando el mejor puente',
    lane: { car: 'en carril general', ready: 'en Ready Lane', sentri: 'en SENTRI', walk: 'a pie' },
    line: (lane) => `de fila ${lane}`,
    inLine: 'de fila',
    plusDrive: (m) => `de fila, más unos ${dur(m, 'es')} de camino`,
    seeOthers: 'Los otros puentes',
    hintSetShort: 'Camino aproximado',
    factTrend: 'Última hora',
    trendShort: (d) => (d >= 5 ? `Subió ${dur(d, 'es')}` : d <= -5 ? `Bajó ${dur(-d, 'es')}` : 'Sin cambio'),
    noLine: 'Sin fila',
    drive: (m) => `Más unos ${dur(m, 'es')} de camino`,
    trendUp: (d) => `Subiendo: ${dur(d, 'es')} más que hace una hora`,
    trendDown: (d) => `Bajando: ${dur(d, 'es')} menos que hace una hora`,
    trendFlat: 'Estable desde hace una hora',
    fresh: (time) => `Actualizado a las ${time}. Tiempos estimados, no garantizados.`,
    old: (time, age) => `Ojo: la última lectura es de las ${time}, hace ${age}.`,
    sample: (day, time) => `Datos de muestra del ${day}, ${time}.`,
    noneLead: 'Ahorita no hay',
    noneName: 'Sin lectura',
    noneWait: (lane) => `CBP no reporta filas abiertas ${lane}.`,
    failLead: 'No pudimos leer los tiempos de CBP',
    failName: 'Sin conexión',
    failWait: 'Lo intentamos de nuevo en un minuto.',
    modes: '¿Cómo cruzas?',
    mode: { car: 'Carril general', ready: 'Ready Lane', sentri: 'SENTRI', walk: 'A pie' },
    modeSub: { car: 'En carro, con pasaporte o visa', ready: 'En carro, con tarjeta con chip', sentri: 'En carro, con membresía SENTRI', walk: 'Cruzo caminando' },
    step: (n) => `Pregunta ${n} de 2`,
    remember: 'Lo recordamos para la próxima vez. Lo puedes cambiar cuando quieras.',
    originSub: 'Así contamos también el camino al puente.',
    zones: 'O elige una zona de Juárez',
    skip: 'Saltar por ahora',
    noOrigin: 'Sin punto de partida',
    privacy: 'Tu ubicación se queda en tu teléfono. No la guardamos.',
    cancel: 'Cancelar',
    cams: 'Ver la fila en vivo, en cámaras oficiales',
    from: (name) => `Desde ${name}`,
    fromGeo: 'Desde mi ubicación',
    fromAny: 'Punto de partida',
    others: 'Los otros puentes',
    parts: (w, d) => `${w} de fila, ${d} de camino`,
    estimate: 'Tiempos estimados, no garantizados.',
    state: { closed: 'Cerrado', na: 'No aplica', pending: 'Sin lectura' },
    today: (name) => `${name} hoy`,
    todaySub: (lane, time) => `La fila ${lane} desde las ${time}`,
    chartAlt: (a, b) => `La fila pasó de ${dur(a, 'es')} a ${dur(b, 'es')}`,
    chartEmpty: 'La gráfica de hoy aparece cuando haya unas horas de lecturas.',
    factWait: 'Fila',
    factLanes: 'Carriles abiertos',
    factToll: 'Peaje en Juárez',
    tollFree: 'Gratis',
    tollPesos: (n) => `${n} pesos`,
    tollShort: (n) => (n ? `Peaje $${n}` : 'Sin peaje'),
    factUsual: 'Lo normal a esta hora',
    factEases: 'Suele bajar',
    easesAt: (hour, wait) => `como a las ${hour} (${wait})`,
    usualKey: { wk: 'Línea tenue: un día entre semana normal.', sat: 'Línea tenue: un sábado normal.', sun: 'Línea tenue: un domingo normal.' },
    noticeEs: 'Aviso de CBP',
    noticeAuto: 'Traducción automática. El aviso original, en inglés:',
    factHours: 'Horario',
    factNotice: 'Aviso de CBP, en inglés',
    hours24: '24 horas',
    otherLanes: 'Con otro carril',
    origins: '¿De dónde sales?',
    geo: 'Usar mi ubicación',
    hintGeoFail: 'No pudimos ver tu ubicación. Elige una zona.',
    share: 'Compartir',
    shareText: (name, wait, lane) => `Ahorita: ${name}, ${wait} ${lane}.`,
    copied: 'Copiado. Pégalo donde quieras.',
    install: 'Agregar a inicio',
    iosHint: 'En iPhone: toca Compartir en Safari y luego "Agregar a inicio".',
    min: 'min',
    h: 'h',
    source: 'Tiempos de espera de U.S. Customs and Border Protection para cruzar de Juárez a El Paso. Son estimados, cambian rápido y no están garantizados. El tiempo de camino también es un estimado. Confirma antes de salir. Cuálpuente no es parte de CBP ni de ningún gobierno.',
    langLabel: 'Idioma',
  },
  en: {
    title: 'Which bridge? Juárez to El Paso border wait times, right now',
    lead: 'Right now, take',
    looking: 'Finding the best bridge',
    lane: { car: 'in the general lanes', ready: 'in the Ready Lane', sentri: 'in SENTRI', walk: 'on foot' },
    line: (lane) => `in line ${lane}`,
    inLine: 'in line',
    plusDrive: (m) => `in line, plus about ${dur(m, 'en')} to get there`,
    seeOthers: 'The other bridges',
    hintSetShort: 'Approximate drive',
    factTrend: 'Past hour',
    trendShort: (d) => (d >= 5 ? `Up ${dur(d, 'en')}` : d <= -5 ? `Down ${dur(-d, 'en')}` : 'No change'),
    noLine: 'No line',
    drive: (m) => `Plus about ${dur(m, 'en')} to get there`,
    trendUp: (d) => `Growing: ${dur(d, 'en')} longer than an hour ago`,
    trendDown: (d) => `Shrinking: ${dur(d, 'en')} shorter than an hour ago`,
    trendFlat: 'Steady for the past hour',
    fresh: (time) => `Updated at ${time}. Estimated times, not guaranteed.`,
    old: (time, age) => `Heads up: the last reading is from ${time}, ${age} ago.`,
    sample: (day, time) => `Sample data from ${day}, ${time}.`,
    noneLead: 'Right now there is',
    noneName: 'No reading',
    noneWait: (lane) => `CBP is not reporting any open lines ${lane}.`,
    failLead: "We couldn't read CBP's wait times",
    failName: 'Offline',
    failWait: 'Trying again in a minute.',
    modes: 'How are you crossing?',
    mode: { car: 'General lanes', ready: 'Ready Lane', sentri: 'SENTRI', walk: 'On foot' },
    modeSub: { car: 'By car, with a passport or visa', ready: 'By car, with a chip-enabled card', sentri: 'By car, with a SENTRI membership', walk: 'Walking across' },
    step: (n) => `Question ${n} of 2`,
    remember: "We'll remember it for next time. You can change it whenever you like.",
    originSub: 'So we can count the drive to the bridge too.',
    zones: 'Or pick an area of Juárez',
    skip: 'Skip for now',
    noOrigin: 'No starting point',
    privacy: "Your location stays on your phone. We don't store it.",
    cancel: 'Cancel',
    cams: 'See the line live on official cameras',
    from: (name) => `From ${name}`,
    fromGeo: 'From my location',
    fromAny: 'Starting point',
    others: 'The other bridges',
    parts: (w, d) => `${w} in line, ${d} driving`,
    estimate: 'Estimated times, not guaranteed.',
    state: { closed: 'Closed', na: 'Not offered', pending: 'No reading' },
    today: (name) => `${name} today`,
    todaySub: (lane, time) => `The line ${lane} since ${time}`,
    chartAlt: (a, b) => `The line went from ${dur(a, 'en')} to ${dur(b, 'en')}`,
    chartEmpty: "Today's chart appears once there are a few hours of readings.",
    factWait: 'Line',
    factLanes: 'Lanes open',
    factToll: 'Toll in Juárez',
    tollFree: 'Free',
    tollPesos: (n) => `${n} pesos`,
    tollShort: (n) => (n ? `Toll $${n}` : 'No toll'),
    factUsual: 'Usual at this hour',
    factEases: 'Usually eases',
    easesAt: (hour, wait) => `around ${hour} (${wait})`,
    usualKey: { wk: 'Faint line: a typical weekday.', sat: 'Faint line: a typical Saturday.', sun: 'Faint line: a typical Sunday.' },
    factHours: 'Hours',
    factNotice: 'CBP notice',
    hours24: '24 hours',
    otherLanes: 'By another lane',
    origins: 'Where are you leaving from?',
    geo: 'Use my location',
    hintGeoFail: "We couldn't see your location. Pick an area.",
    share: 'Share',
    shareText: (name, wait, lane) => `Right now: ${name}, ${wait} ${lane}.`,
    copied: 'Copied. Paste it anywhere.',
    install: 'Add to Home Screen',
    iosHint: 'On iPhone: tap Share in Safari, then "Add to Home Screen".',
    min: 'min',
    h: 'h',
    source: 'Wait times from U.S. Customs and Border Protection for crossing from Juárez into El Paso. They are estimates, change quickly and are not guaranteed. Drive time is an estimate too. Check before you leave. Cuálpuente is not part of CBP or any government.',
    langLabel: 'Language',
  },
};

/* ---------- State ---------- */

const saved = (() => {
  try { return JSON.parse(localStorage.getItem('cp:prefs')) || {}; } catch { return {}; }
})();

const PAGE_LANG = document.documentElement.dataset.page === 'en' ? 'en' : 'es';
const HOME = { es: '/', en: '/en/' };
// Someone who picked the other language before goes straight to it.
if (!params.has('lang') && ['es', 'en'].includes(saved.lang) && saved.lang !== PAGE_LANG) {
  location.replace(HOME[saved.lang] + location.search);
}

const state = {
  // Each language has its own address: / is Spanish, /en/ is English.
  lang: ['es', 'en'].includes(params.get('lang')) ? params.get('lang') : PAGE_LANG,
  mode: MODES.includes(params.get('mode')) ? params.get('mode') : MODES.includes(saved.mode) ? saved.mode : 'car',
  origin: params.has('from') ? params.get('from') : saved.origin || null,
  // First visit: ask how they cross, then where from. Later: null, or the one
  // question being changed.
  ask: (saved.asked || params.has('mode')) ? null : 'mode',
  onboarding: !(saved.asked || params.has('mode')),
  selected: null, // the bridge whose details show below; the best one unless tapped
  geo: null,
  geoFailed: false,
  data: null,
  recent: [],
  typical: null,
  notices: {},
  kind: null, // 'live' | 'cached' | 'sample' | 'failed'
  message: '',
};

function save() {
  try {
    localStorage.setItem('cp:prefs', JSON.stringify({
      lang: state.lang, mode: state.mode, origin: state.origin, asked: !state.onboarding,
    }));
  } catch { /* private mode: nothing to remember */ }
}

/* ---------- Data ---------- */

async function getJSON(url, options = {}) {
  const res = await fetch(url, { signal: AbortSignal.timeout(12000), ...options });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

async function fromCBP() {
  const latest = normalize(await getJSON(SOURCE));
  if (!Object.keys(latest.bridges).length) throw new Error('no local crossings in the feed');
  return latest;
}

async function load() {
  if (!params.has('demo')) {
    // History is a nice-to-have: never let it hold up the answer.
    getJSON(RECENT_URL, { cache: 'no-store' })
      .then((recent) => { if (Array.isArray(recent)) { state.recent = recent; if (state.kind) render(); } })
      .catch(() => {});
    // The usual day and translated notices: extras that can arrive whenever.
    if (TYPICAL_URL) getJSON(TYPICAL_URL).then((d) => { if (d && d.kinds) { state.typical = d; if (state.kind) render(); } }).catch(() => {});
    if (NOTICES_URL) getJSON(NOTICES_URL).then((d) => { if (d && !d.error) { state.notices = d; if (state.kind) render(); } }).catch(() => {});
    // Measured drive times, when the Worker has them and they are fresh.
    if (DRIVE_URL) {
      getJSON(DRIVE_URL, { cache: 'no-store' })
        .then((d) => { state.drive = d && Date.now() - new Date(d.at).getTime() < 45 * 60000 ? d.minutes : null; if (state.kind) render(); })
        .catch(() => {});
    }
    try {
      state.data = await fromCBP().catch(() => getJSON(LIVE_URL, { cache: 'no-store' }));
      state.kind = 'live';
      try { localStorage.setItem('cp:last', JSON.stringify(state.data)); } catch { /* fine */ }
      return render();
    } catch { /* fall through to what we already have */ }
    if (state.kind === 'live' || state.kind === 'cached') return render();
    try {
      const last = JSON.parse(localStorage.getItem('cp:last'));
      if (last && last.bridges) { state.data = last; state.kind = 'cached'; return render(); }
    } catch { /* nothing cached */ }
  }
  try {
    state.data = await getJSON(SAMPLE_URL);
    state.kind = 'sample';
  } catch {
    state.kind = 'failed';
  }
  render();
}

/* ---------- Helpers ---------- */

const locale = () => (state.lang === 'es' ? 'es-MX' : 'en-US');

const clock = (iso) => new Intl.DateTimeFormat(locale(),
  { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: TZ }).format(new Date(iso))
  .replace(/\s?([ap])\.\s?m\./i, ' $1m').toLowerCase();

const dayText = (iso) => new Intl.DateTimeFormat(locale(),
  { day: 'numeric', month: 'long', timeZone: TZ }).format(new Date(iso));

const dayKey = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(iso));

// Minutes as people say them: 45 min, 1 h, 2 h 4 min.
function dur(minutes, lang = state.lang) {
  const t = T[lang];
  const total = Math.round(minutes);
  if (total < 60) return `${total} ${t.min}`;
  const h = Math.floor(total / 60);
  const m = total - h * 60;
  return m ? `${h} ${t.h} ${m} ${t.min}` : `${h} ${t.h}`;
}

const ageText = (minutes) => dur(Math.max(1, minutes));

function hoursText(raw) {
  const t = T[state.lang];
  if (!raw) return '';
  if (/24/.test(raw)) return t.hours24;
  if (state.lang === 'en') return raw.replace('-', ' to ').replace('Midnight', 'midnight').replace('Noon', 'noon');
  return raw.replace('-', ' a ').replace('Midnight', 'medianoche').replace('Noon', 'mediodía');
}

function currentOrigin() {
  if (state.origin === 'geo') return state.geo;
  return ORIGINS.find((o) => o.id === state.origin) || null;
}

const bridgeById = Object.fromEntries(BRIDGES.map((b) => [b.id, b]));

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const SVG = 'http://www.w3.org/2000/svg';
function svg(tag, attrs) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

// A bridge's wait in one past reading, for the lane in use.
function pastWait(entry, id, mode) {
  const b = entry && entry.b && entry.b[id];
  if (!b) return null;
  if (mode === 'walk') return b.walk ?? b.walkReady ?? null;
  return b[mode] ?? null;
}

// Change over the past hour for one bridge, in minutes, or null if unknown.
function hourChange(id, at, min) {
  if (!at || min === null || state.kind !== 'live') return null;
  const now = new Date(at).getTime();
  const before = state.recent
    .map((r) => ({ gap: (now - new Date(r.at).getTime()) / 60000, v: pastWait(r, id, state.mode) }))
    .filter((r) => r.v !== null && r.gap >= 40 && r.gap <= 100)
    .sort((a, b) => Math.abs(a.gap - 60) - Math.abs(b.gap - 60))[0];
  return before ? min - before.v : null;
}

// CBP stamps every reading on the hour, even when the number changed at twenty
// past. The collector notes when it first saw each change; use that when it fits.
function seenAt(at) {
  const last = state.recent[state.recent.length - 1];
  if (state.kind !== 'live' || !at || !last || !last.t) return at;
  const gap = (new Date(last.t).getTime() - new Date(at).getTime()) / 60000;
  return gap > 0 && gap < 75 ? last.t : at;
}

const localClock = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
function localTime(ms) {
  const p = Object.fromEntries(localClock.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { kind: p.weekday === 'Sat' ? 'sat' : p.weekday === 'Sun' ? 'sun' : 'wk', h: (Number(p.hour) % 24) + Number(p.minute) / 60 };
}
const hourLabel = (h) => `${h % 12 || 12} ${h % 24 < 12 ? 'am' : 'pm'}`;

// The usual wait through a day like today for one bridge, hour by hour, once
// the collector has seen at least three such days. Null until then.
function usual(id) {
  const ty = state.typical;
  if (!ty || state.kind !== 'live') return null;
  const { kind, h } = localTime(Date.now());
  if (((ty.days || {})[kind] || 0) < 3) return null;
  const lanes = ((ty.kinds || {})[kind] || {})[id];
  if (!lanes) return null;
  const list = state.mode === 'walk' ? (lanes.walk || lanes.walkReady) : lanes[state.mode];
  if (!list || list.filter((v) => v !== null).length < 12) return null;
  return { kind, list, hour: Math.floor(h) };
}

/* ---------- The sky ---------- */
// The first screen is the sky over El Paso right now, as a field of colour:
// night, dawn, day or sunset, blended by how high the sun is.

const SKIES = {
  // Five colours from the top of the sky to the horizon, the ground below it,
  // the light at the horizon (glow) and a second, softer light higher up (bloom).
  night: { sky: ['#070b1f', '#0c1233', '#141b4a', '#1d2460', '#141940'], ground: '#080b1c', glow: [96, 112, 225, 0.30], bloom: [140, 92, 205, 0.20] },
  dusk: { sky: ['#141a44', '#3b2a6e', '#8a3f73', '#cf655d', '#663050'], ground: '#160e22', glow: [255, 172, 104, 0.62], bloom: [196, 84, 146, 0.36] },
  dawn: { sky: ['#1c2a5e', '#494f8f', '#986c95', '#dc977b', '#684660'], ground: '#181426', glow: [255, 206, 152, 0.48], bloom: [138, 150, 232, 0.32] },
  day: { sky: ['#0d3270', '#18509c', '#2a6fb6', '#3f80bf', '#21507f'], ground: '#0d2140', glow: [204, 230, 255, 0.32], bloom: [92, 172, 238, 0.34] },
};

const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (a, b, t) => {
  const A = hexToRgb(a), B = hexToRgb(b);
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(' ')})`;
};
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function paintSky() {
  const forced = { dawn: [2, true], day: [40, false], sunset: [2, false], night: [-20, false] }[params.get('sky')];
  const now = new Date();
  const elevation = forced ? forced[0] : sunElevation(now);
  const rising = forced ? forced[1] : sunElevation(new Date(now.getTime() + 600000)) > elevation;
  const low = rising ? SKIES.dawn : SKIES.dusk;

  let from, to, t;
  if (elevation <= 0) { from = SKIES.night; to = low; t = clamp01((elevation + 10) / 10); }
  else { from = low; to = SKIES.day; t = clamp01(elevation / 12); }

  from.sky.forEach((c, i) => root.style.setProperty(`--sky-${i + 1}`, mix(c, to.sky[i], t)));
  root.style.setProperty('--ground', mix(from.ground, to.ground, t));
  for (const light of ['glow', 'bloom']) {
    const g = from[light].map((v, i) => lerp(v, to[light][i], t));
    root.style.setProperty(`--${light}`, `rgba(${Math.round(g[0])}, ${Math.round(g[1])}, ${Math.round(g[2])}, ${g[3].toFixed(2)})`);
  }
  root.style.setProperty('--stars', String(clamp01((-elevation - 4) / 6) * 0.8));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = mix(from.sky[0], to.sky[0], t);
}

/* ---------- Motion ---------- */

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const MOVING = '.ask:not([hidden]) :is(.step, h1, .sub, .primary-button, .label, .option, .link, .hint), '
  + '.home:not([hidden]) :is(.choice, .lead, .bridge, .wait, .trend, .fresh, .cue)';
let moving = false;
let arrived = false;
let settle;

// Bring the visible screen in, one line after another.
function arrive() {
  arrived = true;
  $('home').classList.add('ready');
  if (calm.matches) return;
  clearTimeout(settle);
  const parts = [...document.querySelectorAll(MOVING)].filter((node) => node.offsetParent !== null && node.textContent.trim());
  parts.forEach((node) => node.classList.remove('in'));
  void root.offsetWidth;
  parts.forEach((node, i) => {
    node.style.setProperty('--d', `${Math.min(i * 45, 400)}ms`);
    node.classList.add('in');
  });
  $('more').classList.remove('in'); void $('more').offsetWidth; $('more').classList.add('in');
  settle = setTimeout(() => document.querySelectorAll('.in').forEach((node) => node.classList.remove('in')), 1400);
}

// Change screens: the old one leaves quietly, then the new one arrives.
function go(change) {
  if (moving) return;
  if (calm.matches) { change(); scrollTo(0, 0); return; }
  moving = true;
  root.classList.add('leaving');
  setTimeout(() => {
    change();
    scrollTo(0, 0);
    root.classList.remove('leaving');
    arrive();
    moving = false;
  }, 170);
}

/* ---------- Render ---------- */

let lastName = null;

function setName(text) {
  const h1 = $('bridge');
  const span = $('bridge-name');
  if (text !== lastName) {
    span.textContent = text;
    h1.classList.remove('swap');
    void h1.offsetWidth;
    if (lastName !== null && !moving) h1.classList.add('swap');
    lastName = text;
  }
  fit();
}

// Set the bridge name as large as the column allows, on one line.
function fit() {
  const h1 = $('bridge');
  const span = $('bridge-name');
  span.style.whiteSpace = 'nowrap';
  h1.style.setProperty('--fit', '100px');
  const natural = span.getBoundingClientRect().width || 1;
  const available = h1.parentElement.clientWidth;
  const cap = innerWidth < 960 ? 100 : 124;
  let size = Math.min((100 * available) / natural * 0.97, cap);
  if (size < 44) { size = 44; span.style.whiteSpace = ''; }
  h1.style.setProperty('--fit', `${size.toFixed(1)}px`);
}

function button(className, pressed, onClick, ...children) {
  const b = el('button', className);
  b.type = 'button';
  if (pressed !== null) b.setAttribute('aria-pressed', String(pressed));
  b.addEventListener('click', onClick);
  b.append(...children);
  return b;
}

const chevron = (d) => {
  const icon = svg('svg', { width: 14, height: 14, viewBox: '0 0 14 14', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
  icon.append(svg('path', { d }));
  return icon;
};

function waitWords(min) {
  const t = T[state.lang];
  return min <= 2 ? t.noLine : dur(min);
}

// A smooth line through the points that never swings past them (a monotone
// cubic), so a jump between two readings reads as a slope, not a spike.
function smooth(pts) {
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

function drawChart(id) {
  const t = T[state.lang];
  const box = $('chart');
  const latestAt = state.recent.length ? state.recent[state.recent.length - 1].at : null;
  const points = latestAt ? state.recent
    .filter((r) => dayKey(r.at) === dayKey(latestAt))
    .map((r) => ({ at: new Date(r.t || r.at).getTime(), v: pastWait(r, id, state.mode) }))
    .filter((p) => p.v !== null) : [];
  const norm = usual(id);

  if (points.length < 3 && !norm) {
    $('detail-sub').textContent = '';
    box.replaceChildren(el('p', 'empty', t.chartEmpty));
    return;
  }
  const W = 342, H = 132, top = 14, base = 120;
  const t0 = points.length ? points[0].at : 0, t1 = points.length ? points[points.length - 1].at : 0;
  // With a usual day to compare against, the chart spans the whole day, so the
  // faint line also shows what tends to come next. Without one, it spans today's readings.
  const x = norm ? (ms) => (localTime(ms).h / 24) * W : (ms) => ((ms - t0) / (t1 - t0 || 1)) * W;
  // The scale ends on a round figure, so the guide lines read as plain times.
  const peak = Math.max(0, ...points.map((p) => p.v), ...(norm ? norm.list.filter((v) => v !== null) : []));
  const step = peak <= 30 ? 15 : peak <= 60 ? 30 : peak <= 180 ? 60 : 120;
  const max = Math.max(2 * step, Math.ceil(peak / step) * step);
  const y = (v) => base - (v / max) * (base - top);
  const xy = points.map((p) => [x(p.at), y(p.v)]);
  const last = points[points.length - 1];

  const chart = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': last ? t.chartAlt(points[0].v, last.v) : t.factUsual });
  const guides = [max, max / 2];
  chart.append(
    ...guides.map((v) => svg('path', { d: `M0 ${y(v).toFixed(1)} H${W}`, stroke: 'rgba(255,255,255,0.16)', 'stroke-width': 1, 'stroke-dasharray': '2 4' })),
    svg('path', { d: `M0 ${base} H${W}`, stroke: 'rgba(255,255,255,0.28)', 'stroke-width': 1 }),
  );
  if (norm) {
    // Closed hours break the line into runs; each run is smoothed on its own.
    const runs = [[]];
    norm.list.forEach((v, h) => { if (v === null) runs.push([]); else runs[runs.length - 1].push([((h + 0.5) / 24) * W, y(v)]); });
    const d = runs.filter((r) => r.length > 1).map(smooth).join('');
    chart.append(svg('path', { d, fill: 'none', stroke: 'rgba(255,255,255,0.4)', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  }
  if (xy.length > 1) chart.append(svg('path', { d: smooth(xy), fill: 'none', stroke: '#ffffff', 'stroke-width': 2.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  if (last) chart.append(svg('circle', { cx: xy[xy.length - 1][0].toFixed(1), cy: xy[xy.length - 1][1].toFixed(1), r: 5, fill: `var(--${statusFor(last.v)})`, stroke: '#ffffff', 'stroke-width': 2 }));

  // Labels sit over the drawing as text, so they stay one size on every screen.
  const plot = el('div', 'plot');
  plot.append(chart, ...[...guides, 0].map((v) => {
    const label = el('span', 'guide', v ? dur(v) : t.noLine);
    label.style.top = `${(y(v) / H) * 100}%`;
    return label;
  }));
  const axis = el('div', 'axis');
  const ticks = norm ? [0, 6, 12, 18, 24].map(hourLabel) : [clock(new Date(t0).toISOString()), clock(new Date(t1).toISOString())];
  axis.append(...ticks.map((text) => el('span', '', text)));
  box.replaceChildren(plot, axis, ...(norm ? [el('p', 'key', t.usualKey[norm.kind])] : []));
  $('detail-sub').textContent = points.length ? t.todaySub(t.lane[state.mode], clock(new Date(t0).toISOString())) : '';
}

function finishQuestion() {
  go(() => {
    if (state.onboarding && state.ask === 'mode') { state.ask = 'origin'; }
    else { state.ask = null; state.onboarding = false; }
    state.selected = null;
    save();
    render();
  });
}

function renderAsk(t) {
  const first = state.onboarding;
  const body = $('ask-body');
  if (state.ask === 'mode') {
    $('ask-step').textContent = first ? t.step(1) : '';
    $('ask-title').textContent = t.modes;
    $('ask-sub').textContent = '';
    body.replaceChildren(...MODES.map((m) => button('option', first ? null : state.mode === m, () => {
      state.mode = m; finishQuestion();
    }, (() => { const w = el('span'); w.append(el('strong', '', t.mode[m]), el('small', '', t.modeSub[m])); return w; })(), chevron('M5 3 L9 7 L5 11'))));
    $('ask-note').textContent = t.remember;
  } else {
    $('ask-step').textContent = first ? t.step(2) : '';
    $('ask-title').textContent = t.origins;
    $('ask-sub').textContent = t.originSub;
    const zones = el('div', 'zones');
    zones.append(...ORIGINS.map((o) => button('option', first ? null : state.origin === o.id, () => {
      state.origin = o.id; state.geoFailed = false; finishQuestion();
    }, (() => { const w = el('span'); w.append(el('strong', '', o.name[state.lang])); return w; })(), chevron('M5 3 L9 7 L5 11'))));
    body.replaceChildren(
      ...('geolocation' in navigator ? [button('primary-button', null, locate, t.geo)] : []),
      el('p', 'label', state.geoFailed ? t.hintGeoFail : t.zones),
      zones,
      button('link', null, () => { state.origin = null; finishQuestion(); }, first ? t.skip : t.noOrigin),
    );
    $('ask-note').textContent = t.privacy;
  }
  if (!first) body.append(button('link', null, () => go(() => { state.ask = null; render(); }), t.cancel));
}

function render() {
  paint();
  // The first time there is something to show, bring it in.
  if (!arrived && !moving && (state.ask || state.kind)) arrive();
}

function paint() {
  const t = T[state.lang];
  root.lang = state.lang;
  document.title = t.title;

  document.querySelectorAll('.lang a').forEach((a) => {
    if (a.dataset.lang === state.lang) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  });
  document.querySelector('.lang').setAttribute('aria-label', t.langLabel);

  // A question takes over the screen; otherwise show the answer.
  const asking = Boolean(state.ask);
  $('ask').hidden = !asking;
  $('home').hidden = asking;
  $('more').hidden = asking;
  if (asking) { renderAsk(t); return; }

  const origin = currentOrigin();
  const ranked = state.data ? rank(state.data, state.mode, origin, state.drive) : [];
  const v = state.data ? verdict(ranked) : null;
  const byId = Object.fromEntries(ranked.map((r) => [r.id, r]));
  const shownId = byId[state.selected] ? state.selected : v ? v.best.id : null;

  // The two choices
  const originName = state.origin === 'geo' && state.geo ? t.fromGeo
    : origin ? t.from(origin.name[state.lang]) : t.fromAny;
  $('pick-mode').replaceChildren(el('span', '', t.mode[state.mode]), chevron('M3 5 L7 9 L11 5'));
  $('pick-mode').setAttribute('aria-label', `${t.modes} ${t.mode[state.mode]}`);
  $('pick-origin').replaceChildren(el('span', '', originName), chevron('M3 5 L7 9 L11 5'));
  $('pick-origin').setAttribute('aria-label', `${t.origins} ${originName}`);

  // The answer
  const lead = $('lead'), wait = $('wait'), trend = $('trend'), fresh = $('fresh');
  $('mark').style.removeProperty('--lit');
  fresh.className = 'fresh';
  fresh.textContent = '';
  wait.replaceChildren();
  trend.replaceChildren();

  if (!state.kind) {
    lead.textContent = t.looking;
    setName('\u00a0');
  } else if (state.kind === 'failed') {
    lead.textContent = t.failLead;
    setName(t.failName);
    wait.textContent = t.failWait;
  } else if (!v) {
    lead.textContent = t.noneLead;
    setName(t.noneName);
    wait.textContent = t.noneWait(t.lane[state.mode]);
  } else {
    const best = v.best;
    lead.textContent = t.lead;
    setName(bridgeById[best.id].name[state.lang]);

    // The number, a dot for how long that is, and an arrow if it is moving.
    const big = el('span', 'big');
    const dot = el('span', 'dot');
    dot.dataset.status = statusFor(best.min);
    $('mark').style.setProperty('--lit', `var(--${statusFor(best.min)})`);
    big.append(dot, waitWords(best.min));
    const change = hourChange(best.id, best.at, best.min);
    if (change !== null && Math.abs(change) >= 5) {
      const arrow = chevron(change > 0 ? 'M3 10 L10 3 M5 3 H10 V8' : 'M3 4 L10 11 M5 11 H10 V6');
      arrow.setAttribute('role', 'img');
      arrow.removeAttribute('aria-hidden');
      arrow.setAttribute('aria-label', t.trendShort(change));
      big.append(arrow);
    }
    wait.append(big);
    trend.textContent = best.min <= 2 ? t.lane[state.mode]
      : origin && best.drive ? t.plusDrive(best.drive) : t.inLine;

    if (state.kind === 'sample') {
      fresh.textContent = t.sample(dayText(best.at || state.data.fetched), clock(best.at || state.data.fetched));
    } else if (best.at) {
      const seen = seenAt(best.at);
      const age = (Date.now() - new Date(seen).getTime()) / 60000;
      const old = age > OLD_AFTER_MIN;
      fresh.textContent = old ? t.old(clock(seen), ageText(age)) : t.fresh(clock(seen));
      if (old) fresh.classList.add('is-old');
    }
  }
  $('see-others').replaceChildren(el('span', '', t.seeOthers), chevron('M3 5 L7 9 L11 5'));
  $('see-others').hidden = !v || ranked.length < 2;

  // The other bridges, best first. Tap one to see its details below.
  const others = ranked.filter((r) => !v || r.id !== v.best.id);
  $('others').hidden = !v || !others.length;
  $('others-title').textContent = t.others;
  $('rows').replaceChildren(...others.map((r) => {
    const open = r.min !== null;
    const dot = el('span', 'dot');
    dot.dataset.status = open ? statusFor(r.min) : 'none';
    const label = el('span');
    label.append(el('span', 'name', bridgeById[r.id].name[state.lang]));
    const toll = tollFor(r.id, state.mode);
    if (open && toll !== null) label.append(el('span', 'sub', t.tollShort(toll)));
    const total = el('span', 'total', open ? dur(origin ? r.total : r.min) : t.state[r.state] || t.state.pending);
    return button('row' + (open ? '' : ' is-off'), r.id === state.selected, () => {
      state.selected = r.id;
      render();
      const shown = $('detail');
      shown.classList.remove('swap'); void shown.offsetWidth; shown.classList.add('swap');
      $('detail').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    }, dot, label, total, chevron('M5 3 L9 7 L5 11'));
  }));

  // Details for the chosen bridge
  const detail = $('detail'), lanes = $('lanes');
  detail.hidden = lanes.hidden = !shownId;
  if (shownId) {
    const bridge = bridgeById[shownId];
    const raw = state.data.bridges[shownId] || {};
    const row = byId[shownId];
    $('detail-title').textContent = t.today(bridge.name[state.lang]);
    drawChart(shownId);

    const fact = (label, value, stack) => {
      const div = el('div', stack ? 'stack' : '');
      div.append(el('dt', '', label), el('dd', '', value));
      return div;
    };
    const moved = hourChange(shownId, row.at, row.min);
    const toll = tollFor(shownId, state.mode);
    // What this hour usually looks like, and the calmest hour still ahead today.
    const norm = usual(shownId);
    const usualNow = norm ? norm.list[norm.hour] : null;
    let eases = null;
    if (norm && row.min !== null) {
      for (let h = norm.hour + 1; h < 24; h += 1) {
        const v = norm.list[h];
        if (v !== null && v <= row.min - 15 && (!eases || v < eases.v)) eases = { h, v };
      }
    }
    $('facts').replaceChildren(...[
      fact(t.factWait, row.min !== null ? waitWords(row.min) : t.state[row.state] || t.state.pending),
      moved !== null ? fact(t.factTrend, t.trendShort(moved)) : null,
      usualNow !== null && usualNow !== undefined ? fact(t.factUsual, waitWords(usualNow)) : null,
      eases ? fact(t.factEases, t.easesAt(hourLabel(eases.h), waitWords(eases.v))) : null,
      origin && row.min !== null && row.drive ? fact(t.hintSetShort, dur(row.drive)) : null,
      row.lanesOpen !== null && row.lanesOpen !== undefined ? fact(t.factLanes, String(row.lanesOpen)) : null,
      toll !== null ? fact(t.factToll, toll ? t.tollPesos(toll) : t.tollFree) : null,
      raw.hours ? fact(t.factHours, hoursText(raw.hours)) : null,
    ].filter(Boolean));
    const cams = $('cams');
    cams.hidden = !CAMERAS.includes(shownId);
    cams.textContent = t.cams;
    const notice = $('notice');
    notice.hidden = !raw.notice;
    const spanish = state.lang === 'es' && state.notices[shownId] && state.notices[shownId].en === raw.notice ? state.notices[shownId].es : '';
    if (spanish) notice.replaceChildren(el('summary', '', t.noticeEs), el('p', '', spanish), el('p', 'fine', `${t.noticeAuto} ${raw.notice}`));
    else notice.replaceChildren(el('summary', '', t.factNotice), el('p', '', raw.notice || ''));

    $('lanes-title').textContent = t.otherLanes;
    $('lanes-list').replaceChildren(...MODES.map((m) => {
      const l = laneFor(raw, m);
      const div = el('div');
      div.append(el('dt', '', t.mode[m]), el('dd', '', l.state === 'open' ? waitWords(l.min) : t.state[l.state] || t.state.pending));
      return div;
    }));
  }

  // Share and install
  $('share').textContent = t.share;
  $('share').hidden = !v;
  $('install').textContent = t.install;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !navigator.standalone;
  $('action-hint').textContent = state.message || (ios ? t.iosHint : '');

  $('foot-source').textContent = t.source;

  state.answer = v ? {
    name: bridgeById[v.best.id].name[state.lang],
    wait: v.best.min <= 2 ? t.noLine.toLowerCase() : `${dur(v.best.min)} ${t.line(t.lane[state.mode])}`,
    lane: v.best.min <= 2 ? t.lane[state.mode] : '',
  } : null;
}

/* ---------- Location, sharing, installing ---------- */

function locate() {
  navigator.geolocation.getCurrentPosition((pos) => {
    state.geo = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    state.origin = 'geo';
    state.geoFailed = false;
    if (state.ask === 'origin') finishQuestion(); else render();
  }, () => {
    state.geoFailed = true;
    if (state.origin === 'geo') state.origin = null;
    render();
  }, { maximumAge: 300000, timeout: 8000 });
}

$('see-others').addEventListener('click', () => {
  $('others').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
});
$('pick-mode').addEventListener('click', () => go(() => { state.ask = 'mode'; render(); }));
$('pick-origin').addEventListener('click', () => go(() => { state.ask = 'origin'; state.geoFailed = false; render(); }));

$('share').addEventListener('click', async () => {
  if (!state.answer) return;
  const t = T[state.lang];
  const text = t.shareText(state.answer.name, state.answer.wait, state.answer.lane).replace(/\s+\./, '.');
  if (navigator.share) {
    try { await navigator.share({ title: 'cuálpuente', text, url: SITE_URL }); } catch { /* closed the sheet */ }
    return;
  }
  try {
    await navigator.clipboard.writeText(`${text} ${SITE_URL}`);
    state.message = t.copied;
    render();
    setTimeout(() => { state.message = ''; render(); }, 4000);
  } catch { /* nothing to fall back to */ }
});

let installPrompt = null;
addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
  $('install').hidden = false;
});
$('install').addEventListener('click', async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice.catch(() => {});
  installPrompt = null;
  $('install').hidden = true;
});

/* ---------- Wiring ---------- */

document.querySelectorAll('.lang a').forEach((a) => a.addEventListener('click', (event) => {
  event.preventDefault();
  state.lang = a.dataset.lang; save();
  const keep = new URLSearchParams(location.search); keep.delete('lang');
  location.href = HOME[a.dataset.lang] + (keep.size ? `?${keep}` : '');
}));

let resizeTimer;
let lastWidth = innerWidth;
addEventListener('resize', () => {
  // A phone fires this while scrolling, as its address bar hides. Only a change
  // in width can change how the bridge name fits.
  if (innerWidth === lastWidth) return;
  lastWidth = innerWidth;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(fit, 80);
});
if ('IntersectionObserver' in window) {
  const sky = document.querySelector('.sky');
  new IntersectionObserver(([entry]) => sky.classList.toggle('resting', !entry.isIntersecting)).observe(sky);
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);

let lastLoad = 0;
function refresh() { lastLoad = Date.now(); load(); }
setInterval(() => { if (!document.hidden) refresh(); }, 300000);
setInterval(() => { if (!document.hidden) { paintSky(); if (state.kind) render(); } }, 30000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  paintSky();
  if (Date.now() - lastLoad > 60000) refresh();
});

// A saved "my location" choice needs a fresh position each visit.
if (state.origin === 'geo') { if ('geolocation' in navigator && !state.ask) locate(); else state.origin = null; }
paintSky();
render();
refresh();
