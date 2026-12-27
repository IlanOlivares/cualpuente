import { BRIDGES, ORIGINS, MODES, rank, verdict, laneFor, statusFor, sunElevation } from './logic.js';
import { SOURCE, normalize } from './normalize.js';

// The page reads CBP's feed directly. The collector (scripts/collect.mjs, run
// by GitHub Actions) keeps history on the repository's `data` branch, and its
// latest.json is the fallback if CBP can't be reached from the browser.
const DATA = 'https://raw.githubusercontent.com/IlanOlivares/cualpuente/data/';
const LIVE_URL = `${DATA}latest.json`;
const RECENT_URL = `${DATA}recent.json`;
const SAMPLE_URL = 'data/sample.json';
const SITE_URL = 'https://cualpuente.com/';
const TZ = 'America/Denver';
const OLD_AFTER_MIN = 90;

const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const root = document.documentElement;

/* ---------- Words ---------- */

const T = {
  es: {
    title: '¿Cuál puente? El mejor puente para cruzar a El Paso ahorita',
    lead: 'Ahorita, cruza por',
    looking: 'Buscando el mejor puente',
    lane: { car: 'en carril general', ready: 'en Ready Lane', sentri: 'en SENTRI', walk: 'a pie' },
    line: (lane) => `de fila ${lane}`,
    noLine: 'Sin fila',
    drive: (m) => `, más unos ${m} min para llegar`,
    trendUp: (d) => `Subiendo: ${d} min más que hace una hora`,
    trendDown: (d) => `Bajando: ${d} min menos que hace una hora`,
    trendFlat: 'Estable desde hace una hora',
    fresh: (time, age) => `Lectura de CBP de las ${time}, hace ${age}`,
    old: (time, age) => `Ojo: la última lectura de CBP es de las ${time}, hace ${age}`,
    sample: (day, time) => `Datos de muestra del ${day} a las ${time}`,
    noneLead: 'Ahorita no hay',
    noneName: 'Sin lectura',
    noneWait: (lane) => `CBP no reporta filas abiertas ${lane}.`,
    failLead: 'No pudimos leer los tiempos de CBP',
    failName: 'Sin conexión',
    failWait: 'Lo intentamos de nuevo en un minuto.',
    bridges: 'Puentes',
    modes: '¿Cómo cruzas?',
    mode: { car: 'General', ready: 'Ready Lane', sentri: 'SENTRI', walk: 'A pie' },
    state: { closed: 'Cerrado', na: 'No aplica', pending: 'Sin lectura' },
    today: (name) => `${name} hoy`,
    todaySub: (lane, time) => `La fila ${lane} desde las ${time}`,
    chartAlt: (a, b) => `La fila pasó de ${a} a ${b} minutos`,
    chartEmpty: 'La gráfica de hoy aparece cuando haya unas horas de lecturas.',
    factWait: 'Fila',
    factLanes: 'Carriles abiertos',
    factHours: 'Horario',
    factNotice: 'Aviso de CBP (en inglés)',
    hours24: '24 horas',
    otherLanes: 'Con otro carril',
    origins: '¿De dónde sales?',
    geo: 'Mi ubicación',
    hintNone: 'Elige una zona y contamos también el camino al puente.',
    hintSet: 'El camino es un cálculo aproximado, no tráfico en vivo.',
    hintGeoFail: 'No pudimos ver tu ubicación. Elige una zona.',
    share: 'Compartir',
    shareText: (name, wait, lane) => `¿Cuál puente? Ahorita: ${name}, ${wait} ${lane}.`,
    copied: 'Copiado. Pégalo donde quieras.',
    install: 'Agregar a inicio',
    iosHint: 'En iPhone: toca Compartir en Safari y luego "Agregar a inicio".',
    min: 'min',
    h: 'h',
    source: 'Tiempos de espera de U.S. Customs and Border Protection para cruzar de Juárez a El Paso. CBP los actualiza más o menos cada hora.',
    note: 'Son estimados y cambian rápido. ¿Cuál puente? no es parte de CBP ni de ningún gobierno.',
    langLabel: 'Idioma',
  },
  en: {
    title: '¿Cuál puente? The best bridge into El Paso right now',
    lead: 'Right now, take',
    looking: 'Finding the best bridge',
    lane: { car: 'in the general lanes', ready: 'in the Ready Lane', sentri: 'in SENTRI', walk: 'on foot' },
    line: (lane) => `in line ${lane}`,
    noLine: 'No line',
    drive: (m) => `, plus about ${m} min to get there`,
    trendUp: (d) => `Growing: ${d} min longer than an hour ago`,
    trendDown: (d) => `Shrinking: ${d} min shorter than an hour ago`,
    trendFlat: 'Steady for the past hour',
    fresh: (time, age) => `CBP reading from ${time}, ${age} ago`,
    old: (time, age) => `Heads up: CBP's last reading is from ${time}, ${age} ago`,
    sample: (day, time) => `Sample data from ${day} at ${time}`,
    noneLead: 'Right now there is',
    noneName: 'No reading',
    noneWait: (lane) => `CBP is not reporting any open lines ${lane}.`,
    failLead: "We couldn't read CBP's wait times",
    failName: 'Offline',
    failWait: 'Trying again in a minute.',
    bridges: 'Bridges',
    modes: 'How are you crossing?',
    mode: { car: 'General', ready: 'Ready Lane', sentri: 'SENTRI', walk: 'On foot' },
    state: { closed: 'Closed', na: 'Not offered', pending: 'No reading' },
    today: (name) => `${name} today`,
    todaySub: (lane, time) => `The line ${lane} since ${time}`,
    chartAlt: (a, b) => `The line went from ${a} to ${b} minutes`,
    chartEmpty: "Today's chart appears once there are a few hours of readings.",
    factWait: 'Line',
    factLanes: 'Lanes open',
    factHours: 'Hours',
    factNotice: 'CBP notice',
    hours24: '24 hours',
    otherLanes: 'By another lane',
    origins: 'Where are you leaving from?',
    geo: 'My location',
    hintNone: "Pick an area and we'll count the drive to the bridge too.",
    hintSet: 'The drive is a rough estimate, not live traffic.',
    hintGeoFail: "We couldn't see your location. Pick an area.",
    share: 'Share',
    shareText: (name, wait, lane) => `¿Cuál puente? Right now: ${name}, ${wait} ${lane}.`,
    copied: 'Copied. Paste it anywhere.',
    install: 'Add to Home Screen',
    iosHint: 'On iPhone: tap Share in Safari, then "Add to Home Screen".',
    min: 'min',
    h: 'h',
    source: 'Wait times from U.S. Customs and Border Protection for crossing from Juárez into El Paso. CBP updates them about once an hour.',
    note: 'Times are estimates and change quickly. ¿Cuál puente? is not part of CBP or any government.',
    langLabel: 'Language',
  },
};

/* ---------- State ---------- */

const saved = (() => {
  try { return JSON.parse(localStorage.getItem('cp:prefs')) || {}; } catch { return {}; }
})();

const state = {
  lang: ['es', 'en'].includes(params.get('lang')) ? params.get('lang')
    : saved.lang || ((navigator.language || 'es').toLowerCase().startsWith('en') ? 'en' : 'es'),
  mode: MODES.includes(params.get('mode')) ? params.get('mode') : MODES.includes(saved.mode) ? saved.mode : 'car',
  origin: params.has('from') ? params.get('from') : saved.origin || null,
  selected: null, // the bridge whose details show below; the best one unless tapped
  geo: null,
  geoFailed: false,
  data: null,
  recent: [],
  kind: null, // 'live' | 'cached' | 'sample' | 'failed'
  message: '',
};

function save() {
  try {
    localStorage.setItem('cp:prefs', JSON.stringify({
      lang: state.lang, mode: state.mode, origin: state.origin === 'geo' ? null : state.origin,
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

function ageText(minutes) {
  const t = T[state.lang];
  if (minutes < 60) return `${Math.max(1, Math.round(minutes))} ${t.min}`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes - h * 60);
  return m ? `${h} ${t.h} ${m} ${t.min}` : `${h} ${t.h}`;
}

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

/* ---------- The sky ---------- */
// The first screen is the sky over El Paso right now, as a field of colour:
// night, dawn, day or sunset, blended by how high the sun is.

const SKIES = {
  night: { sky: ['#0c1230', '#131a42', '#1a2250', '#20285a', '#141a3e'], ground: '#0a0e24', glow: [110, 125, 220, 0.2] },
  dusk: { sky: ['#191b46', '#46296a', '#8f3d6a', '#b5525c', '#4f2748'], ground: '#1a0f22', glow: [240, 150, 90, 0.6] },
  dawn: { sky: ['#1f2a5c', '#4f4a86', '#96607f', '#c07a6c', '#4a3350'], ground: '#1c1428', glow: [250, 190, 130, 0.55] },
  day: { sky: ['#123a74', '#1c549a', '#2a6cb0', '#3a7cbc', '#1c4474'], ground: '#0f2444', glow: [170, 210, 245, 0.4] },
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
  const g = from.glow.map((v, i) => lerp(v, to.glow[i], t));
  root.style.setProperty('--glow', `rgba(${Math.round(g[0])}, ${Math.round(g[1])}, ${Math.round(g[2])}, ${g[3].toFixed(2)})`);
  root.style.setProperty('--stars', String(clamp01((-elevation - 4) / 6) * 0.8));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = mix(from.sky[0], to.sky[0], t);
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
    if (lastName !== null) h1.classList.add('swap');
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

function toggle(label, pressed, onClick, className) {
  const b = el('button', className, label);
  b.type = 'button';
  b.setAttribute('aria-pressed', String(pressed));
  b.addEventListener('click', onClick);
  return b;
}

function waitWords(min) {
  const t = T[state.lang];
  return min <= 2 ? t.noLine : `${min} ${t.min}`;
}

function drawChart(id) {
  const t = T[state.lang];
  const box = $('chart');
  const latestAt = state.recent.length ? state.recent[state.recent.length - 1].at : null;
  const points = latestAt ? state.recent
    .filter((r) => dayKey(r.at) === dayKey(latestAt))
    .map((r) => ({ at: new Date(r.at).getTime(), v: pastWait(r, id, state.mode) }))
    .filter((p) => p.v !== null) : [];

  if (points.length < 3) {
    $('detail-sub').textContent = '';
    box.replaceChildren(el('p', 'empty', t.chartEmpty));
    return;
  }
  const W = 342, H = 112, top = 10, base = 100;
  const t0 = points[0].at, t1 = points[points.length - 1].at;
  const max = Math.max(30, ...points.map((p) => p.v));
  const xy = points.map((p) => [((p.at - t0) / (t1 - t0 || 1)) * W, base - (p.v / max) * (base - top)]);
  const last = points[points.length - 1];

  const chart = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': t.chartAlt(points[0].v, last.v) });
  chart.append(
    svg('path', { d: `M0 ${base + 8} H${W}`, stroke: 'rgba(255,255,255,0.28)', 'stroke-width': 1 }),
    svg('polyline', { points: xy.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' '), fill: 'none', stroke: '#ffffff', 'stroke-width': 2.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
    svg('circle', { cx: xy[xy.length - 1][0].toFixed(1), cy: xy[xy.length - 1][1].toFixed(1), r: 5, fill: `var(--${statusFor(last.v)})`, stroke: '#ffffff', 'stroke-width': 2 }),
  );
  const axis = el('div', 'axis');
  axis.append(el('span', '', clock(new Date(t0).toISOString())), el('span', '', clock(new Date(t1).toISOString())));
  box.replaceChildren(chart, axis);
  $('detail-sub').textContent = t.todaySub(t.lane[state.mode], clock(new Date(t0).toISOString()));
}

function render() {
  const t = T[state.lang];
  root.lang = state.lang;
  document.title = t.title;

  document.querySelectorAll('.lang button').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.lang === state.lang));
  });
  document.querySelector('.lang').setAttribute('aria-label', t.langLabel);

  const origin = currentOrigin();
  const ranked = state.data ? rank(state.data, state.mode, origin) : [];
  const v = state.data ? verdict(ranked) : null;
  const byId = Object.fromEntries(ranked.map((r) => [r.id, r]));
  const shownId = byId[state.selected] ? state.selected : v ? v.best.id : null;

  // Lane switch
  const modes = $('modes');
  modes.setAttribute('aria-label', t.modes);
  modes.replaceChildren(...MODES.map((m) => toggle(t.mode[m], state.mode === m, () => {
    state.mode = m; state.selected = null; save(); render();
  })));

  // The five bridges, best first. Tap one to see its details below.
  const strip = $('strip');
  strip.setAttribute('aria-label', t.bridges);
  strip.replaceChildren(...ranked.map((r) => {
    const name = bridgeById[r.id].name[state.lang];
    const open = r.min !== null;
    const b = toggle('', r.id === shownId, () => {
      state.selected = r.id;
      render();
      $('detail').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    }, (v && v.best.id === r.id ? 'is-best ' : '') + (open ? '' : 'is-off'));
    b.setAttribute('aria-label', `${name}: ${open ? `${r.min} ${t.min}` : t.state[r.state] || t.state.pending}`);
    const short = (bridgeById[r.id].short || bridgeById[r.id].name)[state.lang];
    b.append(el('span', 'mins', open ? String(r.min) : '–'), el('span', 'name', short));
    return b;
  }));

  // The answer
  const lead = $('lead'), wait = $('wait'), trend = $('trend'), fresh = $('fresh');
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

    const pill = el('span', 'pill');
    const dot = el('span', 'dot');
    dot.dataset.status = statusFor(best.min);
    pill.append(dot, waitWords(best.min));
    const lane = t.lane[state.mode];
    wait.append(pill, el('span', '', (best.min <= 2 ? lane : t.line(lane)) + (origin && best.drive ? t.drive(best.drive) : '')));

    // Is the line growing or shrinking? Compare with the reading about an hour before.
    if (best.at && state.kind === 'live') {
      const now = new Date(best.at).getTime();
      const before = state.recent
        .map((r) => ({ gap: (now - new Date(r.at).getTime()) / 60000, v: pastWait(r, best.id, state.mode) }))
        .filter((r) => r.v !== null && r.gap >= 40 && r.gap <= 100)
        .sort((a, b) => Math.abs(a.gap - 60) - Math.abs(b.gap - 60))[0];
      if (before) {
        const d = best.min - before.v;
        const arrow = svg('svg', { width: 14, height: 14, viewBox: '0 0 14 14', fill: 'none', stroke: '#ffffff', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
        arrow.append(svg('path', { d: d >= 5 ? 'M3 10 L10 3 M5 3 H10 V8' : d <= -5 ? 'M3 4 L10 11 M5 11 H10 V6' : 'M2 7 H12' }));
        trend.append(arrow, d >= 5 ? t.trendUp(d) : d <= -5 ? t.trendDown(-d) : t.trendFlat);
      }
    }

    if (state.kind === 'sample') {
      fresh.textContent = t.sample(dayText(best.at || state.data.fetched), clock(best.at || state.data.fetched));
    } else if (best.at) {
      const age = (Date.now() - new Date(best.at).getTime()) / 60000;
      const old = age > OLD_AFTER_MIN;
      fresh.textContent = (old ? t.old : t.fresh)(clock(best.at), ageText(age));
      if (old) fresh.classList.add('is-old');
    }
  }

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
    $('facts').replaceChildren(...[
      fact(t.factWait, row.min !== null ? waitWords(row.min) : t.state[row.state] || t.state.pending),
      row.lanesOpen !== null && row.lanesOpen !== undefined ? fact(t.factLanes, String(row.lanesOpen)) : null,
      raw.hours ? fact(t.factHours, hoursText(raw.hours)) : null,
      raw.notice ? fact(t.factNotice, raw.notice, true) : null,
    ].filter(Boolean));

    $('lanes-title').textContent = t.otherLanes;
    $('lanes-list').replaceChildren(...MODES.map((m) => {
      const l = laneFor(raw, m);
      const div = el('div');
      div.append(el('dt', '', t.mode[m]), el('dd', '', l.state === 'open' ? waitWords(l.min) : t.state[l.state] || t.state.pending));
      return div;
    }));
  }

  // Starting point
  $('origins-title').textContent = t.origins;
  $('origin-row').replaceChildren(
    ...ORIGINS.map((o) => toggle(o.name[state.lang], state.origin === o.id, () => {
      state.origin = state.origin === o.id ? null : o.id;
      state.geoFailed = false; state.selected = null; save(); render();
    }, 'chip')),
    ...('geolocation' in navigator ? [toggle(t.geo, state.origin === 'geo', locate, 'chip')] : []),
  );
  $('origin-hint').textContent = state.geoFailed ? t.hintGeoFail : origin ? t.hintSet : t.hintNone;

  // Share and install
  $('share').textContent = t.share;
  $('share').hidden = !v;
  $('install').textContent = t.install;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !navigator.standalone;
  $('action-hint').textContent = state.message || (ios ? t.iosHint : '');

  $('foot-source').textContent = t.source;
  $('foot-note').textContent = t.note;

  state.answer = v ? {
    name: bridgeById[v.best.id].name[state.lang],
    wait: v.best.min <= 2 ? t.noLine.toLowerCase() : `${v.best.min} ${t.min} ${t.line(t.lane[state.mode])}`,
    lane: v.best.min <= 2 ? t.lane[state.mode] : '',
  } : null;
}

/* ---------- Location, sharing, installing ---------- */

function locate() {
  if (state.origin === 'geo') { state.origin = null; render(); return; }
  navigator.geolocation.getCurrentPosition((pos) => {
    state.geo = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    state.origin = 'geo';
    state.geoFailed = false;
    state.selected = null;
    render();
  }, () => {
    state.geoFailed = true;
    render();
  }, { maximumAge: 300000, timeout: 8000 });
}

$('share').addEventListener('click', async () => {
  if (!state.answer) return;
  const t = T[state.lang];
  const text = t.shareText(state.answer.name, state.answer.wait, state.answer.lane).replace(/\s+\./, '.');
  if (navigator.share) {
    try { await navigator.share({ title: '¿Cuál puente?', text, url: SITE_URL }); } catch { /* closed the sheet */ }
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

document.querySelectorAll('.lang button').forEach((b) => b.addEventListener('click', () => {
  state.lang = b.dataset.lang; save(); render();
}));

let resizeTimer;
addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(fit, 80);
});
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

if (state.origin === 'geo') state.origin = null;
paintSky();
render();
refresh();
