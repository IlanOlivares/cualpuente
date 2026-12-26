import { BRIDGES, ORIGINS, MODES, rank, verdict, hueFor, severity, sunElevation } from './logic.js';

// The collector (scripts/collect.mjs, run by GitHub Actions) writes this file
// to the repository's `data` branch every few minutes.
const LIVE_URL = 'https://raw.githubusercontent.com/IlanOlivares/cualpuente/data/latest.json';
const SAMPLE_URL = 'data/sample.json';
const TZ = 'America/Denver';
const OLD_AFTER_MIN = 90;

const params = new URLSearchParams(location.search);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (id) => document.getElementById(id);
const root = document.documentElement;

/* ---------- Words ---------- */

const T = {
  es: {
    title: '¿Cuál puente? El mejor puente para cruzar ahorita',
    north: 'Voy a El Paso',
    south: 'Voy a Juárez',
    lead: 'Ahorita, cruza por',
    looking: 'Buscando el mejor puente',
    lane: { car: 'en carril general', ready: 'en Ready Lane', sentri: 'en SENTRI', walk: 'a pie' },
    wait: (m, lane) => `<strong>${m} min</strong> de fila ${lane}`,
    noLine: (lane) => `<strong>Sin fila</strong> ${lane}`,
    drive: (m) => `, más unos ${m} min para llegar`,
    alsoMore: (name, d) => `${name} te tomaría ${d} min más.`,
    alsoLine: (name, d) => `${name} tiene ${d} min más de fila.`,
    alsoSame: (name) => `${name} anda casi igual.`,
    fresh: (time, age) => `Lectura de CBP de las ${time}, hace ${age}.`,
    old: (time, age) => `Ojo: la última lectura de CBP es de las ${time}, hace ${age}.`,
    sample: (day, time) => `Datos de muestra del ${day} a las ${time}. Los datos en vivo empiezan cuando el sitio se publique.`,
    noneLead: 'Ahorita no hay',
    noneName: 'Sin lectura',
    noneWait: (lane) => `CBP no reporta filas abiertas ${lane}.`,
    failLead: 'No pudimos leer los tiempos de CBP',
    failName: 'Sin conexión',
    failWait: 'Lo intentamos de nuevo en un minuto.',
    southLead: 'Hacia Juárez',
    southName: 'Todavía sin datos',
    southWait: 'Nadie publica en vivo la fila de El Paso a Juárez.',
    southAlso: 'Es lo siguiente que vamos a medir. Mientras, la respuesta hacia El Paso sí es en vivo.',
    modes: '¿Cómo cruzas?',
    mode: { car: 'Carril general', ready: 'Ready Lane', sentri: 'SENTRI', walk: 'A pie' },
    origins: '¿De dónde sales?',
    geo: 'Mi ubicación',
    hintNone: 'Elige una zona y contamos también el camino al puente.',
    hintSet: 'El camino es un cálculo aproximado, no tráfico en vivo.',
    hintGeoFail: 'No pudimos ver tu ubicación. Elige una zona.',
    all: 'Todos los puentes',
    head: ['Puente', 'Fila', 'Carriles abiertos', 'Horario'],
    state: { closed: 'Cerrado', na: 'No aplica', pending: 'Sin lectura' },
    stateShort: { closed: 'cerrado', na: 'no aplica', pending: 'sin lectura' },
    min: 'min',
    hours24: '24 horas',
    source: 'Tiempos de espera de U.S. Customs and Border Protection, que los actualiza más o menos cada hora.',
    note: 'Son estimados y cambian rápido. ¿Cuál puente? no es parte de CBP ni de ningún gobierno.',
    h: 'h',
    langLabel: 'Idioma',
  },
  en: {
    title: '¿Cuál puente? The best bridge to cross right now',
    north: 'Going to El Paso',
    south: 'Going to Juárez',
    lead: 'Right now, take',
    looking: 'Finding the best bridge',
    lane: { car: 'in the general lanes', ready: 'in the Ready Lane', sentri: 'in SENTRI', walk: 'on foot' },
    wait: (m, lane) => `<strong>${m} min</strong> in line ${lane}`,
    noLine: (lane) => `<strong>No line</strong> ${lane}`,
    drive: (m) => `, plus about ${m} min to get there`,
    alsoMore: (name, d) => `${name} would take ${d} min longer.`,
    alsoLine: (name, d) => `${name} has ${d} more min of line.`,
    alsoSame: (name) => `${name} is about the same.`,
    fresh: (time, age) => `CBP reading from ${time}, ${age} ago.`,
    old: (time, age) => `Heads up: CBP's last reading is from ${time}, ${age} ago.`,
    sample: (day, time) => `Sample data from ${day} at ${time}. Live data starts when the site is published.`,
    noneLead: 'Right now there is',
    noneName: 'No reading',
    noneWait: (lane) => `CBP is not reporting any open lines ${lane}.`,
    failLead: "We couldn't read CBP's wait times",
    failName: 'Offline',
    failWait: 'Trying again in a minute.',
    southLead: 'Into Juárez',
    southName: 'No data yet',
    southWait: 'Nobody publishes the live line from El Paso into Juárez.',
    southAlso: "It's the next thing we'll measure. Meanwhile, the answer into El Paso is live.",
    modes: 'How are you crossing?',
    mode: { car: 'General lanes', ready: 'Ready Lane', sentri: 'SENTRI', walk: 'On foot' },
    origins: 'Where are you leaving from?',
    geo: 'My location',
    hintNone: "Pick an area and we'll count the drive to the bridge too.",
    hintSet: 'The drive is a rough estimate, not live traffic.',
    hintGeoFail: "We couldn't see your location. Pick an area.",
    all: 'Every bridge',
    head: ['Bridge', 'Line', 'Lanes open', 'Hours'],
    state: { closed: 'Closed', na: 'Not offered', pending: 'No reading' },
    stateShort: { closed: 'closed', na: 'not offered', pending: 'no reading' },
    min: 'min',
    hours24: '24 hours',
    source: 'Wait times from U.S. Customs and Border Protection, which updates them about once an hour.',
    note: '¿Cuál puente? is not part of CBP or any government. Times are estimates and change quickly.',
    h: 'h',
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
  dir: params.get('dir') === 'south' ? 'south' : 'north',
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

/* ---------- Colour ---------- */

function paint(minutes, hasAnswer) {
  const forced = params.get('sky');
  const night = forced ? forced === 'night' : sunElevation(new Date()) < -2;
  const sev = hasAnswer ? severity(minutes) : 0;
  const hue = hasAnswer ? hueFor(minutes) : 245;
  const calm = hasAnswer ? 1 : 0.55;
  const l = night ? 0.2 + 0.035 * sev : 0.9 - 0.13 * sev;
  const c = (night ? 0.045 + 0.05 * sev : 0.085 + 0.08 * sev) * calm;
  root.dataset.sky = night ? 'night' : 'day';
  root.style.setProperty('--h', hue.toFixed(1));
  // The gradient leans cooler for calm greens and hotter for long waits.
  root.style.setProperty('--lean', hue > 120 ? '30' : '-26');
  root.style.setProperty('--l', l.toFixed(3));
  root.style.setProperty('--c', c.toFixed(3));
  root.style.setProperty('--ink-l', night ? '0.95' : '0.2');
  // Match the browser chrome to the page once the colour has settled.
  clearTimeout(paint.timer);
  paint.timer = setTimeout(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(document.body).backgroundColor;
  }, 1500);
}

/* ---------- Render ---------- */

let lastName = null;
const view = BRIDGES.map(() => ({ target: null, shown: 0, best: false, off: true }));

function setName(text, fitToWidth) {
  const el = $('bridge');
  const span = $('bridge-name');
  if (text !== lastName) {
    span.textContent = text;
    el.classList.remove('swap');
    void el.offsetWidth;
    if (lastName !== null) el.classList.add('swap');
    lastName = text;
  }
  el.dataset.fit = fitToWidth ? '1' : '';
  fit();
}

function fit() {
  const el = $('bridge');
  const span = $('bridge-name');
  if (!el.dataset.fit) { el.style.removeProperty('--fit'); span.style.whiteSpace = ''; return; }
  span.style.whiteSpace = 'nowrap';
  el.style.setProperty('--fit', '100px');
  const natural = span.getBoundingClientRect().width || 1;
  const available = el.clientWidth;
  const cap = Math.min(innerHeight * 0.27, innerWidth < 960 ? 208 : 272);
  let size = Math.min((100 * available) / natural * 0.985, cap);
  if (size < 60) { size = 60; span.style.whiteSpace = ''; }
  el.style.setProperty('--fit', `${size.toFixed(1)}px`);
}

function chip(label, pressed, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'chip';
  b.textContent = label;
  b.setAttribute('aria-pressed', String(pressed));
  b.addEventListener('click', onClick);
  return b;
}

function render() {
  const t = T[state.lang];
  const north = state.dir === 'north';
  root.lang = state.lang;
  document.title = t.title;
  document.body.dataset.dir = state.dir;

  document.querySelectorAll('.lang button').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.lang === state.lang));
  });
  document.querySelector('.lang').setAttribute('aria-label', t.langLabel);
  document.querySelectorAll('.direction button').forEach((b) => {
    b.textContent = t[b.dataset.dir];
    b.setAttribute('aria-pressed', String(b.dataset.dir === state.dir));
  });

  // Choices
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
  $('all-summary').textContent = t.all;
  $('all-head').replaceChildren(...t.head.map((h, i) => {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = h;
    if (i === 1 || i === 2) th.className = 'num';
    return th;
  }));

  const ranked = state.data ? rank(state.data, state.mode, origin) : [];
  const byId = Object.fromEntries(ranked.map((r) => [r.id, r]));
  const v = north && state.data ? verdict(ranked) : null;

  // Diagram labels and the table, always west to east
  $('spans').replaceChildren(...BRIDGES.map((b, i) => {
    const r = byId[b.id];
    const li = document.createElement('li');
    const open = north && r && r.min !== null;
    const best = Boolean(v && v.best.id === b.id);
    view[i].target = open ? r.min : null;
    view[i].best = best;
    view[i].off = !open;
    li.className = (best ? 'is-best ' : '') + (open || !north ? '' : 'is-off');
    const mins = document.createElement('span');
    mins.className = 'mins';
    if (open) mins.innerHTML = `${r.min}<small>${t.min}</small>`;
    else if (north && r) mins.textContent = t.stateShort[r.state] || t.stateShort.pending;
    else mins.innerHTML = '&nbsp;';
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = b.name[state.lang];
    li.append(mins, name);
    return li;
  }));

  $('all').hidden = !state.data || !north;
  $('all-body').replaceChildren(...BRIDGES.map((b) => {
    const r = byId[b.id];
    const raw = state.data && state.data.bridges[b.id];
    const tr = document.createElement('tr');
    if (v && v.best.id === b.id) tr.className = 'is-best';
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = b.full[state.lang];
    const cells = [
      [r && r.min !== null ? `${r.min} ${t.min}` : t.state[(r && r.state) || 'pending'] || t.state.pending, 'num'],
      [r && r.lanesOpen !== null && r.lanesOpen !== undefined ? String(r.lanesOpen) : '', 'num'],
      [raw ? hoursText(raw.hours) : '', ''],
    ].map(([text, cls]) => {
      const td = document.createElement('td');
      td.textContent = text;
      if (cls) td.className = cls;
      return td;
    });
    tr.append(th, ...cells);
    return tr;
  }));

  // The answer
  const lead = $('lead'), wait = $('wait'), also = $('also'), fresh = $('fresh');
  fresh.className = 'fresh';
  also.textContent = '';
  fresh.textContent = '';

  if (!north) {
    lead.textContent = t.southLead;
    setName(t.southName, false);
    wait.textContent = t.southWait;
    also.textContent = t.southAlso;
    paint(null, false);
  } else if (!state.kind) {
    lead.textContent = t.looking;
    setName('\u00a0', false);
    wait.textContent = '';
    paint(null, false);
  } else if (state.kind === 'failed') {
    lead.textContent = t.failLead;
    setName(t.failName, false);
    wait.textContent = t.failWait;
    paint(null, false);
  } else if (!v) {
    lead.textContent = t.noneLead;
    setName(t.noneName, false);
    wait.textContent = t.noneWait(t.lane[state.mode]);
    paint(null, false);
  } else {
    const best = v.best;
    lead.textContent = t.lead;
    setName(bridgeById[best.id].name[state.lang], true);
    const lane = t.lane[state.mode];
    wait.innerHTML = (best.min <= 2 ? t.noLine(lane) : t.wait(best.min, lane)) +
      (origin && best.drive ? t.drive(best.drive) : '') + '.';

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
    paint(origin ? best.total : best.min, true);
  }

  if (reduceMotion.matches) { view.forEach((c) => { c.shown = c.target || 0; }); draw(0); }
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

/* ---------- The river ---------- */
// Each bridge is a short deck over the river. The line waiting to cross is
// drawn as it is: one dot for every five minutes, backing up into Juárez and
// moving faster where the wait is shorter.

const canvas = $('flow');
const ctx = canvas.getContext('2d');
const bankNorth = document.querySelector('.bank-north');
const bankSouth = document.querySelector('.bank-south');
let RIVER_Y = 58;
let QUEUE_Y = 98;
let STEP = 12;
let unit = 1;
let lastFrame = 0;

function sizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.round(canvas.clientWidth * dpr);
  const h = Math.round(canvas.clientHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Roomier on big screens.
  const next = Math.max(1, Math.min(1.55, canvas.clientHeight / 330));
  if (next !== unit || !bankNorth.style.top) {
    unit = next;
    RIVER_Y = 58 * unit;
    QUEUE_Y = 98 * unit;
    STEP = 12 * unit;
    bankNorth.style.top = `${RIVER_Y - 30 * unit - 8}px`;
    bankSouth.style.top = `${RIVER_Y + 20 * unit}px`;
  }
}

function draw(now) {
  sizeCanvas();
  const W = canvas.clientWidth;
  const H = canvas.clientHeight;
  const dt = Math.min(0.1, (now - lastFrame) / 1000 || 0);
  lastFrame = now;
  const time = now / 1000;
  const ink = getComputedStyle(canvas).color;
  const still = reduceMotion.matches;

  ctx.clearRect(0, 0, W, H);
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineCap = 'round';

  // Water: two soft lines that drift east.
  for (const [offset, alpha, width] of [[0, 0.34, 2.5], [9, 0.16, 2]]) {
    ctx.beginPath();
    for (let x = -4; x <= W + 4; x += 6) {
      const y = RIVER_Y + offset * unit + Math.sin(x / (58 * unit) - (still ? 0 : time * 0.35) + offset) * 3.2 * unit;
      if (x === -4) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width * unit;
    ctx.stroke();
  }

  const maxDots = Math.max(3, Math.floor((H - QUEUE_Y - 8) / STEP));

  view.forEach((col, i) => {
    const x = ((i + 0.5) * W) / view.length;
    const strong = col.best ? 1 : 0.42;

    // Deck
    ctx.globalAlpha = col.off ? 0.28 : strong;
    ctx.lineWidth = (col.best ? 5 : 3) * unit;
    ctx.setLineDash(col.off && state.dir === 'north' ? [1, 8 * unit] : []);
    ctx.beginPath();
    ctx.moveTo(x, RIVER_Y - 24 * unit);
    ctx.lineTo(x, RIVER_Y + 30 * unit);
    ctx.stroke();
    ctx.setLineDash([]);

    // The road up to the bridge, so an empty lane still reads as a lane.
    if (!col.off) {
      ctx.globalAlpha = col.best ? 0.22 : 0.12;
      ctx.lineWidth = 1.5 * unit;
      ctx.beginPath();
      ctx.moveTo(x, QUEUE_Y);
      ctx.lineTo(x, H - 6);
      ctx.stroke();
    }

    // Ease the queue toward its new length when the answer changes.
    const target = col.target === null ? 0 : Math.max(1, col.target / 5);
    col.shown = still ? target : col.shown + (target - col.shown) * Math.min(1, dt * 4);
    if (col.target === null && col.shown < 0.05) return;

    const minutes = col.target === null ? 30 : col.target;
    const period = 0.75 + minutes / 20;
    const p = still ? 0 : ((time / period) + i * 0.37) % 1;
    const r = (col.best ? 4.2 : 3.2) * unit;
    const count = Math.min(col.shown, maxDots);
    const cut = col.shown > maxDots;

    // Every dot moves up one place per beat; a new one fades in at the back.
    for (let k = 0; k <= Math.ceil(count); k++) {
      let a = Math.max(0, Math.min(1, count - k + (cut ? 1 : p))) * strong;
      if (cut && k > maxDots - 5) a *= Math.max(0, (maxDots - k) / 5);
      if (a <= 0.01) continue;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(x, QUEUE_Y + (k - p) * STEP, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // The one at the front crosses and is gone.
    if (!still && col.target !== null) {
      const e = 1 - (1 - p) ** 3;
      ctx.globalAlpha = strong * (1 - p) ** 1.4;
      ctx.beginPath();
      ctx.arc(x, QUEUE_Y - STEP - e * (QUEUE_Y - STEP - 8 * unit), r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  ctx.globalAlpha = 1;
}

function loop(now) {
  if (!document.hidden && !reduceMotion.matches) draw(now);
  requestAnimationFrame(loop);
}

/* ---------- Wiring ---------- */

document.querySelectorAll('.lang button').forEach((b) => b.addEventListener('click', () => {
  state.lang = b.dataset.lang; save(); render();
}));
document.querySelectorAll('.direction button').forEach((b) => b.addEventListener('click', () => {
  state.dir = b.dataset.dir; render();
}));

let resizeTimer;
addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { fit(); if (reduceMotion.matches) draw(0); }, 80);
});
if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);

let lastLoad = 0;
function refresh() { lastLoad = Date.now(); load(); }
setInterval(() => { if (!document.hidden) refresh(); }, 120000);
setInterval(() => { if (!document.hidden && state.kind) render(); }, 30000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && Date.now() - lastLoad > 60000) refresh();
});

if (state.origin === 'geo') state.origin = null;
render();
refresh();
requestAnimationFrame(loop);
