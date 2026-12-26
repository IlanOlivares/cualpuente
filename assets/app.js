import { BRIDGES, ORIGINS, MODES, rank, verdict, statusFor, sunElevation } from './logic.js';

// The collector (scripts/collect.mjs, run by GitHub Actions) writes this file
// to the repository's `data` branch every few minutes.
const LIVE_URL = 'https://raw.githubusercontent.com/IlanOlivares/cualpuente/data/latest.json';
const SAMPLE_URL = 'data/sample.json';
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
    alsoMore: (name, d) => `${name} te tomaría ${d} min más.`,
    alsoLine: (name, d) => `${name} tiene ${d} min más de fila.`,
    alsoSame: (name) => `${name} anda casi igual.`,
    fresh: (time, age) => `Lectura de CBP de las ${time}, hace ${age}`,
    old: (time, age) => `Ojo: la última lectura de CBP es de las ${time}, hace ${age}`,
    sample: (day, time) => `Datos de muestra del ${day} a las ${time}`,
    noneLead: 'Ahorita no hay',
    noneName: 'Sin lectura',
    noneWait: (lane) => `CBP no reporta filas abiertas ${lane}.`,
    failLead: 'No pudimos leer los tiempos de CBP',
    failName: 'Sin conexión',
    failWait: 'Lo intentamos de nuevo en un minuto.',
    modes: '¿Cómo cruzas?',
    mode: { car: 'General', ready: 'Ready Lane', sentri: 'SENTRI', walk: 'A pie' },
    origins: '¿De dónde sales?',
    geo: 'Mi ubicación',
    hintNone: 'Elige una zona y contamos también el camino al puente.',
    hintSet: 'El camino es un cálculo aproximado, no tráfico en vivo.',
    hintGeoFail: 'No pudimos ver tu ubicación. Elige una zona.',
    state: { closed: 'Cerrado', na: 'No aplica', pending: 'Sin lectura' },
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
    alsoMore: (name, d) => `${name} would take ${d} min longer.`,
    alsoLine: (name, d) => `${name} has ${d} more min of line.`,
    alsoSame: (name) => `${name} is about the same.`,
    fresh: (time, age) => `CBP reading from ${time}, ${age} ago`,
    old: (time, age) => `Heads up: CBP's last reading is from ${time}, ${age} ago`,
    sample: (day, time) => `Sample data from ${day} at ${time}`,
    noneLead: 'Right now there is',
    noneName: 'No reading',
    noneWait: (lane) => `CBP is not reporting any open lines ${lane}.`,
    failLead: "We couldn't read CBP's wait times",
    failName: 'Offline',
    failWait: 'Trying again in a minute.',
    modes: 'How are you crossing?',
    mode: { car: 'General', ready: 'Ready Lane', sentri: 'SENTRI', walk: 'On foot' },
    origins: 'Where are you leaving from?',
    geo: 'My location',
    hintNone: "Pick an area and we'll count the drive to the bridge too.",
    hintSet: 'The drive is a rough estimate, not live traffic.',
    hintGeoFail: "We couldn't see your location. Pick an area.",
    state: { closed: 'Closed', na: 'Not offered', pending: 'No reading' },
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
  geo: null,
  geoFailed: false,
  data: null,
  kind: null, // 'live' | 'cached' | 'sample' | 'failed'
};

function save() {
  try {
    localStorage.setItem('cp:prefs', JSON.stringify({
      lang: state.lang, mode: state.mode, origin: state.origin === 'geo' ? null : state.origin,
    }));
  } catch { /* private mode: nothing to remember */ }
}

/* ---------- Data ---------- */

async function getJSON(url) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

async function load() {
  if (!params.has('demo')) {
    try {
      state.data = await getJSON(LIVE_URL);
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

const clock = (iso) => new Intl.DateTimeFormat(state.lang === 'es' ? 'es-MX' : 'en-US',
  { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: TZ }).format(new Date(iso))
  .replace(/\s?([ap])\.\s?m\./i, ' $1m').toLowerCase();

const dayText = (iso) => new Intl.DateTimeFormat(state.lang === 'es' ? 'es-MX' : 'en-US',
  { day: 'numeric', month: 'long', timeZone: TZ }).format(new Date(iso));

function ageText(minutes) {
  const t = T[state.lang];
  if (minutes < 60) return `${Math.max(1, Math.round(minutes))} ${t.min}`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes - h * 60);
  return m ? `${h} ${t.h} ${m} ${t.min}` : `${h} ${t.h}`;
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

/* ---------- The sky ---------- */
// The background is the sky over El Paso right now: night, dawn, day or
// sunset, blended by how high the sun is.

const SKIES = {
  night: { sky: ['#0c1230', '#172250', '#222a5c', '#2a2f66'], far: '#141a3c', near: '#0a0e24' },
  dusk: { sky: ['#2b2a5e', '#7a3a78', '#c04a68', '#eda05a'], far: '#5b2a4e', near: '#2a1730' },
  dawn: { sky: ['#34437a', '#6f5a8c', '#b86c74', '#eeb08a'], far: '#5a4668', near: '#2e2540' },
  day: { sky: ['#163f7a', '#1f5a9e', '#2f73b4', '#5c9ad0'], far: '#2c507c', near: '#1b3352' },
};

const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => {
  const A = hexToRgb(a), B = hexToRgb(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(' ')})`;
};
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function paintSky() {
  const forced = { dawn: [3, true], day: [40, false], sunset: [3, false], night: [-20, false] }[params.get('sky')];
  const now = new Date();
  const elevation = forced ? forced[0] : sunElevation(now);
  const rising = forced ? forced[1] : sunElevation(new Date(now.getTime() + 600000)) > elevation;
  const low = rising ? SKIES.dawn : SKIES.dusk;

  let from, to, t;
  if (elevation <= 0) { from = SKIES.night; to = low; t = clamp01((elevation + 10) / 10); }
  else { from = low; to = SKIES.day; t = clamp01(elevation / 12); }

  from.sky.forEach((c, i) => root.style.setProperty(`--sky-${i + 1}`, mix(c, to.sky[i], t)));
  root.style.setProperty('--ridge-far', mix(from.far, to.far, t));
  root.style.setProperty('--ridge-near', mix(from.near, to.near, t));
  root.style.setProperty('--sun', rising ? '#ffe2b8' : '#ffd9a0');
  // The sun shows only near the horizon, where it sits behind the ridge.
  root.style.setProperty('--sun-opacity', String(clamp01((elevation + 5) / 3) * clamp01((9 - elevation) / 3)));
  root.style.setProperty('--sun-y', `${65 - Math.max(-5, Math.min(9, elevation)) * 1.5}vh`);
  root.style.setProperty('--stars', String(clamp01((-elevation - 4) / 6) * 0.8));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = mix(from.sky[0], to.sky[0], t);
}

// Keep the sun clear of the answer: on a short screen it simply sits lower,
// further behind the ridge.
function placeSun() {
  const sun = document.querySelector('.sun');
  const answer = document.querySelector('.answer');
  const last = [...answer.children].reverse().find((n) => n.offsetHeight > 0);
  if (!sun || !last) return;
  const bottom = last.getBoundingClientRect().bottom + scrollY;
  root.style.setProperty('--sun-min', `${Math.round(bottom + sun.offsetWidth / 2 + 16)}px`);
}

/* ---------- Render ---------- */

let lastName = null;

function setName(text, fitToWidth) {
  const h1 = $('bridge');
  const span = $('bridge-name');
  if (text !== lastName) {
    span.textContent = text;
    h1.classList.remove('swap');
    void h1.offsetWidth;
    if (lastName !== null) h1.classList.add('swap');
    lastName = text;
  }
  h1.dataset.fit = fitToWidth ? '1' : '';
  fit();
}

// Set the bridge name as large as the column allows, on one line.
function fit() {
  const h1 = $('bridge');
  const span = $('bridge-name');
  if (!h1.dataset.fit) { h1.style.removeProperty('--fit'); span.style.whiteSpace = ''; return; }
  span.style.whiteSpace = 'nowrap';
  h1.style.setProperty('--fit', '100px');
  const natural = span.getBoundingClientRect().width || 1;
  const cap = innerWidth < 960 ? 104 : 136;
  let size = Math.min((100 * h1.clientWidth) / natural * 0.98, cap);
  if (size < 44) { size = 44; span.style.whiteSpace = ''; }
  h1.style.setProperty('--fit', `${size.toFixed(1)}px`);
}

function chip(label, pressed, onClick) {
  const b = el('button', 'chip', label);
  b.type = 'button';
  b.setAttribute('aria-pressed', String(pressed));
  b.addEventListener('click', onClick);
  return b;
}

function render() {
  const t = T[state.lang];
  root.lang = state.lang;
  document.title = t.title;

  document.querySelectorAll('.lang button').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.lang === state.lang));
  });
  document.querySelector('.lang').setAttribute('aria-label', t.langLabel);

  $('modes-legend').textContent = t.modes;
  $('mode-row').replaceChildren(...MODES.map((m) => chip(t.mode[m], state.mode === m, () => {
    state.mode = m; save(); render();
  })));
  $('origins-legend').textContent = t.origins;
  $('origin-row').replaceChildren(
    ...ORIGINS.map((o) => chip(o.name[state.lang], state.origin === o.id, () => {
      state.origin = state.origin === o.id ? null : o.id;
      state.geoFailed = false; save(); render();
    })),
    ...('geolocation' in navigator ? [chip(t.geo, state.origin === 'geo', locate)] : []),
  );
  const origin = currentOrigin();
  $('origin-hint').textContent = state.geoFailed ? t.hintGeoFail : origin ? t.hintSet : t.hintNone;
  $('foot-source').textContent = t.source;
  $('foot-note').textContent = t.note;

  const ranked = state.data ? rank(state.data, state.mode, origin) : [];
  const v = state.data ? verdict(ranked) : null;

  // Every bridge, best first; a bar as long as its line.
  const longest = Math.max(30, ...ranked.map((r) => r.min || 0));
  const list = $('bridges');
  const rows = ranked.map((r) => {
    const li = list.querySelector(`[data-id="${r.id}"]`) || (() => {
      const node = el('li');
      node.dataset.id = r.id;
      const track = el('span', 'track');
      track.append(el('span', 'fill'));
      node.append(el('span', 'name'), track, el('span', 'mins'));
      return node;
    })();
    const open = r.min !== null;
    li.className = (v && v.best.id === r.id ? 'is-best ' : '') + (open ? '' : 'is-off');
    li.querySelector('.name').textContent = bridgeById[r.id].name[state.lang];
    li.querySelector('.track').hidden = !open;
    li.querySelector('.fill').style.width = open ? `${Math.max(3, (r.min / longest) * 100)}%` : '0';
    li.querySelector('.mins').textContent = open ? `${r.min} ${t.min}` : t.state[r.state] || t.state.pending;
    return li;
  });
  list.replaceChildren(...rows);
  list.hidden = !state.data;

  // The answer
  const lead = $('lead'), wait = $('wait'), also = $('also'), fresh = $('fresh');
  fresh.className = 'fresh';
  also.textContent = '';
  fresh.textContent = '';
  wait.replaceChildren();

  if (!state.kind) {
    lead.textContent = t.looking;
    setName('\u00a0', false);
  } else if (state.kind === 'failed') {
    lead.textContent = t.failLead;
    setName(t.failName, true);
    wait.textContent = t.failWait;
  } else if (!v) {
    lead.textContent = t.noneLead;
    setName(t.noneName, true);
    wait.textContent = t.noneWait(t.lane[state.mode]);
  } else {
    const best = v.best;
    lead.textContent = t.lead;
    setName(bridgeById[best.id].name[state.lang], true);

    const pill = el('span', 'pill');
    const dot = el('span', 'dot');
    dot.dataset.status = statusFor(best.min);
    pill.append(dot, best.min <= 2 ? t.noLine : `${best.min} ${t.min}`);
    const lane = t.lane[state.mode];
    const rest = (best.min <= 2 ? lane : t.line(lane)) + (origin && best.drive ? t.drive(best.drive) : '');
    wait.append(pill, el('span', '', rest));

    if (v.next) {
      const name = bridgeById[v.next.id].name[state.lang];
      const d = origin ? v.next.total - best.total : v.next.min - best.min;
      if (d > 5) also.textContent = origin ? t.alsoMore(name, d) : t.alsoLine(name, d);
      else if (Math.abs(d) <= 5) also.textContent = t.alsoSame(name);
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
  placeSun();
}

/* ---------- Location ---------- */

function locate() {
  if (state.origin === 'geo') { state.origin = null; render(); return; }
  navigator.geolocation.getCurrentPosition((pos) => {
    state.geo = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    state.origin = 'geo';
    state.geoFailed = false;
    render();
  }, () => {
    state.geoFailed = true;
    render();
  }, { maximumAge: 300000, timeout: 8000 });
}

/* ---------- Wiring ---------- */

document.querySelectorAll('.lang button').forEach((b) => b.addEventListener('click', () => {
  state.lang = b.dataset.lang; save(); render();
}));

let resizeTimer;
addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { fit(); placeSun(); }, 80);
});
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { fit(); placeSun(); });

let lastLoad = 0;
function refresh() { lastLoad = Date.now(); load(); }
setInterval(() => { if (!document.hidden) refresh(); }, 120000);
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
