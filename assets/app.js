import { BRIDGES, ORIGINS, MODES, rank, verdict, laneFor, statusFor, tollFor } from './logic.js';
import { SOURCE, normalize, onlyRealLanes } from './normalize.js';
import * as words from './strings.js';
import * as derive from './derive.js';
import { skyAt } from './sky.js';
import { shareLink } from './share.js';

const { T, hourLabel } = words;
const { CAMERAS, OLD_AFTER_MIN, chartShape, easesAt, hasGaps, hold } = derive;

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

const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const root = document.documentElement;

/* ---------- State ---------- */

const saved = (() => {
  try { return JSON.parse(localStorage.getItem('cp:prefs')) || {}; } catch { return {}; }
})();

const PAGE_LANG = document.documentElement.dataset.page === 'en' ? 'en' : 'es';
const HOME = { es: '/', en: '/en/' };
// Someone who picked the other language before goes straight to it.
const leaving = !params.has('lang') && ['es', 'en'].includes(saved.lang) && saved.lang !== PAGE_LANG;
if (leaving) {
  location.replace(HOME[saved.lang] + location.search);
}

// A shared link brings its lane, for someone who has never picked one. It opens
// on the answer; the questions wait for a visit without a link.
const SHARED = MODES.includes(params.get('lane')) ? params.get('lane') : null;

const state = {
  // Each language has its own address: / is Spanish, /en/ is English.
  lang: ['es', 'en'].includes(params.get('lang')) ? params.get('lang') : PAGE_LANG,
  mode: [params.get('mode'), saved.asked && saved.mode, SHARED, saved.mode].find((m) => MODES.includes(m)) || 'car',
  origin: params.has('from') ? params.get('from') : saved.origin || null,
  // First visit: ask how they cross, then where from. Later: null, or the one
  // question being changed.
  ask: (saved.asked || params.has('mode') || SHARED) ? null : 'mode',
  onboarding: !(saved.asked || params.has('mode') || SHARED),
  asked: Boolean(saved.asked || params.has('mode')),
  bridge: BRIDGES.some((b) => b.id === saved.bridge) ? saved.bridge : null, // the one they keep, if any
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
      lang: state.lang, mode: state.mode, origin: state.origin, asked: state.asked,
      bridge: state.bridge || undefined,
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
    // History is a nice-to-have, unless CBP left gaps that it can fill.
    const history = getJSON(RECENT_URL, { cache: 'no-store' })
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
      const latest = await fromCBP().catch(() => getJSON(LIVE_URL, { cache: 'no-store' }));
      if (hasGaps(latest)) await Promise.race([history, new Promise((done) => setTimeout(done, 2500))]);
      state.data = latest;
      state.kind = 'live';
      try { localStorage.setItem('cp:last', JSON.stringify(state.data)); } catch { /* fine */ }
      return render();
    } catch { /* fall through to what we already have */ }
    if (state.kind === 'live' || state.kind === 'cached') return render();
    try {
      const last = JSON.parse(localStorage.getItem('cp:last'));
      if (last && last.bridges) { state.data = onlyRealLanes(last); state.kind = 'cached'; return render(); }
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

// The shared formatters, in the language on screen.
const clock = (iso) => words.clock(iso, state.lang);
const dayText = (iso) => words.dayText(iso, state.lang);
const dur = (minutes) => words.dur(minutes, state.lang);
const ageText = (minutes) => words.ageText(minutes, state.lang);
const hoursText = (raw) => words.hoursText(raw, state.lang);
const waitWords = (min) => words.waitWords(min, state.lang);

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

// The trend, the sighting time and the usual day only make sense beside a live reading.
const hourChange = (row) => (state.kind === 'live' && !row.held ? derive.hourChange(state.recent, row.id, state.mode, row.at, row.min) : null);
const seenAt = (row) => (state.kind === 'live' && !row.held ? derive.seenAt(state.recent, row.at) : row.at);
const usual = (id) => (state.kind === 'live' ? derive.usual(state.typical, id, state.mode) : null);

/* ---------- The sky ---------- */
// The first screen is the sky over El Paso right now, as a field of colour:
// night, dawn, day or sunset, blended by how high the sun is.

function paintSky() {
  const forced = { dawn: [2, true], day: [40, false], sunset: [2, false], night: [-20, false] }[params.get('sky')];
  const { sky, ground, glow, bloom, stars } = skyAt(new Date(), forced);
  sky.forEach((c, i) => root.style.setProperty(`--sky-${i + 1}`, c));
  root.style.setProperty('--ground', ground);
  root.style.setProperty('--glow', glow);
  root.style.setProperty('--bloom', bloom);
  root.style.setProperty('--stars', String(stars));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = sky[0];
}

/* ---------- Motion ---------- */

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const MOVING = '.ask:not([hidden]) :is(.step, h1, .sub, .primary-button, .label, .option, .link, .hint), '
  + '.home:not([hidden]) :is(.choice, .lead, .bridge, .wait, .trend, .fresh, .note, .cue)';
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

// The header logo's opening, once per visit. It loads on its own, so nothing
// waits for it, and the still logo stays on the page underneath.
function openLogo() {
  if (leaving) return;
  try {
    if (sessionStorage.getItem('cp:opened')) return;
    sessionStorage.setItem('cp:opened', '1');
  } catch { return; } // can't tell a refresh from a first visit
  if (calm.matches || document.hidden) return;
  import('./logo-motion.js').then(({ MOTION_END, MOTION_CLIP_X, openingAt }) => {
    const logo = $('mark').querySelector('.logo');
    const clip = svg('clipPath', { id: 'crossing' });
    clip.append(svg('rect', { x: -20, y: -4, width: MOTION_CLIP_X + 20, height: 84 }));
    const cars = svg('g', { 'clip-path': 'url(#crossing)' });
    cars.append(...openingAt(0).map((d) => svg('circle', { cy: d.y, ...(d.lit ? { class: 'lit', fill: 'var(--lit, #ffc27a)' } : { fill: 'currentColor' }) })));
    const draw = (t) => openingAt(t).forEach((d, i) => {
      const dot = cars.children[i];
      dot.setAttribute('cx', d.x.toFixed(2));
      dot.setAttribute('r', d.r.toFixed(2));
      dot.setAttribute('fill-opacity', d.opacity.toFixed(3));
    });
    draw(0);
    logo.prepend(clip, cars); // before the line, so the line is drawn on top
    logo.classList.add('moving');
    let from;
    requestAnimationFrame(function frame(now) {
      from ??= now;
      const t = (now - from) / 1000;
      if (t < MOTION_END && !calm.matches) { draw(t); requestAnimationFrame(frame); return; }
      logo.classList.remove('moving');
      clip.remove(); cars.remove();
    });
  }).catch(() => {});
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

function drawChart(id) {
  const t = T[state.lang];
  const box = $('chart');
  const norm = usual(id);
  const shape = chartShape(state.recent, id, state.mode, norm);

  if (!shape) {
    $('detail-sub').textContent = '';
    box.replaceChildren(el('p', 'empty', t.chartEmpty));
    return;
  }
  const { width: W, height: H, base, first, last } = shape;
  const chart = svg('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': last ? t.chartAlt(first.v, last.v) : t.factUsual });
  chart.append(
    ...shape.guides.map((g) => svg('path', { d: `M0 ${g.y.toFixed(1)} H${W}`, stroke: 'rgba(255,255,255,0.16)', 'stroke-width': 1, 'stroke-dasharray': '2 4' })),
    svg('path', { d: `M0 ${base} H${W}`, stroke: 'rgba(255,255,255,0.28)', 'stroke-width': 1 }),
  );
  if (norm) chart.append(svg('path', { d: shape.usual, fill: 'none', stroke: 'rgba(255,255,255,0.4)', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  if (shape.line) chart.append(svg('path', { d: shape.line, fill: 'none', stroke: '#ffffff', 'stroke-width': 2.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
  if (last) chart.append(svg('circle', { cx: last.x.toFixed(1), cy: last.y.toFixed(1), r: 5, fill: `var(--${statusFor(last.v)})`, stroke: '#ffffff', 'stroke-width': 2 }));

  // Labels sit over the drawing as text, so they stay one size on every screen.
  const plot = el('div', 'plot');
  plot.append(chart, ...[...shape.guides, { v: 0, y: base }].map((g) => {
    const label = el('span', 'guide', g.v ? dur(g.v) : t.noLine);
    label.style.top = `${(g.y / H) * 100}%`;
    return label;
  }));
  const axis = el('div', 'axis');
  const ticks = norm ? [0, 6, 12, 18, 24].map(hourLabel) : [clock(new Date(first.at).toISOString()), clock(new Date(last.at).toISOString())];
  axis.append(...ticks.map((text) => el('span', '', text)));
  box.replaceChildren(plot, axis, ...(norm ? [el('p', 'key', t.usualKey[norm.kind])] : []));
  $('detail-sub').textContent = first ? t.todaySub(t.lane[state.mode], clock(new Date(first.at).toISOString())) : '';
}

function finishQuestion() {
  go(() => {
    if (state.onboarding && state.ask === 'mode') { state.ask = 'origin'; }
    else { state.ask = null; state.onboarding = false; state.asked = true; }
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

// Open one bridge's details, further down the page.
function showDetail(id) {
  state.selected = id;
  render();
  const shown = $('detail');
  shown.classList.remove('swap'); void shown.offsetWidth; shown.classList.add('swap');
  shown.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'start' });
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
  const data = state.kind === 'live' ? hold(state.data, state.recent) : state.data;
  const ranked = data ? rank(data, state.mode, origin, state.drive) : [];
  const v = state.data ? verdict(ranked, state.bridge) : null;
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
    lead.textContent = v.isMine ? t.mineLead : t.lead;
    setName(bridgeById[best.id].name[state.lang]);

    // The number, a dot for how long that is, and an arrow if it is moving.
    const big = el('span', 'big');
    const dot = el('span', 'dot');
    dot.dataset.status = statusFor(best.min);
    $('mark').style.setProperty('--lit', `var(--${statusFor(best.min)})`);
    big.append(dot, waitWords(best.min));
    const change = hourChange(best);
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
      const seen = seenAt(best);
      const age = (Date.now() - new Date(seen).getTime()) / 60000;
      const old = best.held || age > OLD_AFTER_MIN;
      fresh.textContent = old ? t.old(clock(seen), ageText(age)) : t.fresh(clock(seen));
      if (old) fresh.classList.add('is-old');
    }
  }
  // Beside the bridge someone keeps: a much faster one, or why theirs is not shown.
  const other = v && (v.faster || v.shut);
  $('note').hidden = !other;
  if (other) {
    const name = bridgeById[other.id].name[state.lang];
    $('note').textContent = v.faster ? t.mineFaster(name, v.saves) : t.mineShut(name, other.state);
    $('note').onclick = () => showDetail(other.id);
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
    if (r.held) label.append(el('span', 'sub', t.widgetOld(clock(r.at))));
    else if (open && toll !== null) label.append(el('span', 'sub', t.tollShort(toll)));
    const total = el('span', 'total', open ? dur(origin ? r.total : r.min) : t.state[r.state] || t.state.pending);
    return button('row' + (open ? '' : ' is-off'), r.id === state.selected, () => showDetail(r.id), dot, label, total, chevron('M5 3 L9 7 L5 11'));
  }));

  // Details for the chosen bridge
  const detail = $('detail'), lanes = $('lanes');
  detail.hidden = lanes.hidden = !shownId;
  if (shownId) {
    const bridge = bridgeById[shownId];
    const raw = data.bridges[shownId] || {};
    const row = byId[shownId];
    $('detail-title').textContent = t.today(bridge.name[state.lang]);
    drawChart(shownId);

    const fact = (label, value, stack) => {
      const div = el('div', stack ? 'stack' : '');
      div.append(el('dt', '', label), el('dd', '', value));
      return div;
    };
    const moved = hourChange(row);
    const toll = tollFor(shownId, state.mode);
    // What this hour usually looks like, and the calmest hour still ahead today.
    const norm = usual(shownId);
    const usualNow = norm ? norm.list[norm.hour] : null;
    const eases = easesAt(norm, row.min);
    $('facts').replaceChildren(...[
      fact(t.factWait, row.min !== null ? waitWords(row.min) : t.state[row.state] || t.state.pending),
      row.held ? fact(t.factHeld, clock(row.at)) : null,
      moved !== null ? fact(t.factTrend, t.trendShort(moved)) : null,
      usualNow !== null && usualNow !== undefined ? fact(t.factUsual, waitWords(usualNow)) : null,
      eases ? fact(t.factEases, t.easesAt(hourLabel(eases.h), waitWords(eases.v))) : null,
      origin && row.min !== null && row.drive ? fact(t.hintSetShort, dur(row.drive)) : null,
      row.lanesOpen !== null && row.lanesOpen !== undefined ? fact(t.factLanes, String(row.lanesOpen)) : null,
      toll !== null ? fact(t.factToll, toll ? t.tollPesos(toll) : t.tollFree) : null,
      raw.hours ? fact(t.factHours, hoursText(raw.hours)) : null,
    ].filter(Boolean));
    // Alerts are only in the app, so say so where the app offers them.
    $('in-app').hidden = !/iphone|ipod/i.test(navigator.userAgent);
    $('in-app').textContent = t.inApp;
    const cams = $('cams');
    cams.hidden = !CAMERAS.includes(shownId);
    cams.textContent = t.cams;
    if (WORKER) cams.href = `${WORKER}/camera/${shownId}`;
    const kept = state.bridge === shownId;
    $('mine').textContent = kept ? t.mineUnset : t.mineSet;
    $('mine').onclick = () => {
      state.bridge = kept ? null : shownId;
      state.selected = shownId; // stay on this bridge's details
      save();
      render();
    };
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
    id: v.best.id,
    name: bridgeById[v.best.id].name[state.lang],
    wait: v.best.min <= 2 ? t.noLine.toLowerCase() : `${dur(v.best.min)} ${t.line(t.lane[state.mode])}`,
    lane: [v.best.min <= 2 ? t.lane[state.mode] : '', v.best.held ? `(${clock(v.best.at)})` : ''].filter(Boolean).join(' '),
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
  const url = shareLink(state.answer.id, state.mode, state.lang);
  if (navigator.share) {
    try { await navigator.share({ title: 'cuálpuente', text, url }); } catch { /* closed the sheet */ }
    return;
  }
  try {
    await navigator.clipboard.writeText(`${text} ${url}`);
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
openLogo();
