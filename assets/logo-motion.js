'worklet'; // the app runs this file on its drawing thread; the site ignores this line

// The logo's opening animation: five lines move up to the border, cars cross,
// others join, and it ends when the lit dot reaches the front. Pure numbers, no
// drawing, so the site and the app can share it. Units are the mark's own 92 x 76
// box. See "Motion" in brand/cualpuente-brand-guideline.pdf.

export const MOTION_END = 2.1;    // seconds; the frame at this time is the logo
export const MOTION_CLIP_X = 88;  // dots are cut off here, behind the middle of the line

// Each line, top to bottom. start: cars waiting at first. go: when the line moves
// up one place. join: when another car arrives at the back.
const LINES = [
  { start: 4, go: [0.36, 1.02], join: [0.58] },
  { start: 5, go: [0.6], join: [0.92] },
  { start: 4, go: [0.25, 0.72, 1.19], join: [], lit: true },
  { start: 3, go: [0.84], join: [0.3, 0.94] },
  { start: 3, go: [0.46, 1.1], join: [0.78] },
];
const STEP = 0.52, WAVE = 0.045, JOIN = 0.8;
const GAP = 16, FRONT = 70, AWAY = -14, ACROSS = 28;
const FADE = [1, 0.84, 0.68, 0.54, 0.42];
const ARRIVE = 1.19 + WAVE + STEP; // the lit dot takes the front

const clamp = (v) => Math.max(0, Math.min(1, v));
const easeInOut = (v) => { const c = clamp(v); return c < 0.5 ? 4 * c ** 3 : 1 - ((-2 * c + 2) ** 3) / 2; };
const easeOut = (v) => 1 - (1 - clamp(v)) ** 3;

// Strength follows position: full at the front, fading back along the line.
function strength(x) {
  if (x >= FRONT) return 1;
  if (x < 6) return 0.42 * clamp((x - AWAY) / 20);
  const p = (FRONT - x) / GAP, i = Math.min(3, Math.floor(p));
  return FADE[i] + (FADE[i + 1] - FADE[i]) * (p - i);
}

const CARS = LINES.flatMap((line, row) => {
  const waiting = Array.from({ length: line.start }, (_, slot) => ({ row, slot, lit: !!line.lit && slot === line.start - 1 }));
  const joining = line.join.map((at, j) => ({ row, at, slot: line.start + j - line.go.filter((g) => g <= at).length, lit: false }));
  return [...waiting, ...joining];
});

function xOf(car, t) {
  let x = FRONT - car.slot * GAP;
  if (car.at !== undefined) x = AWAY + (x - AWAY) * easeOut((t - car.at) / JOIN);
  let slot = car.slot;
  for (const go of LINES[car.row].go) {
    if (car.at !== undefined && go <= car.at) continue;
    if (slot < 0) break;
    x += (slot === 0 ? ACROSS : GAP) * easeInOut((t - go - slot * WAVE) / STEP);
    slot -= 1;
  }
  return x;
}

// Every dot at time t, always the same number in the same order:
// { x, y, r, opacity, lit }.
export function dotsAt(t) {
  return CARS.map((car) => {
    const x = xOf(car, t);
    const swell = car.lit ? 0.4 * clamp((t - ARRIVE + 0.4) / 0.4) + 1.1 * Math.sin(Math.PI * clamp((t - ARRIVE + 0.12) / 0.36)) : 0;
    return { x, y: 6 + car.row * 16, r: 6 + swell, opacity: car.lit ? 1 : strength(x), lit: car.lit };
  });
}

// The page and the splash screen already show the still logo, so an opening has
// to start from it. Nothing moves in the first 0.25 s: meanwhile, the few dots
// that differ fade in or out, and the rest is dotsAt(t), untouched.
const MEET = 0.2;
const same = (a) => (b) => a.x === b.x && a.y === b.y && a.lit === b.lit;
const STILL = dotsAt(MOTION_END).filter((d) => d.x <= FRONT);
const NEW = dotsAt(0).map((d) => !STILL.some(same(d)));
const GONE = STILL.filter((d) => !dotsAt(0).some(same(d)));

export function openingAt(t) {
  const p = clamp(t / MEET);
  return [
    ...dotsAt(t).map((d, i) => Object.assign(d, { opacity: d.opacity * (NEW[i] ? p : 1) })),
    ...GONE.map((d) => Object.assign({}, d, { opacity: d.opacity * (1 - p) })),
  ];
}
