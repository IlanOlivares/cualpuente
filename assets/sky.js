// The sky over El Paso at a given moment, as a field of colour: night, dawn,
// day or sunset, blended by how high the sun is.

import { sunElevation } from './logic.js';

export const SKIES = {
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

// `forced` is an optional [elevation, rising], for looking at one sky on demand.
export function skyAt(date, forced) {
  const elevation = forced ? forced[0] : sunElevation(date);
  const rising = forced ? forced[1] : sunElevation(new Date(date.getTime() + 600000)) > elevation;
  const low = rising ? SKIES.dawn : SKIES.dusk;

  let from, to, t;
  if (elevation <= 0) { from = SKIES.night; to = low; t = clamp01((elevation + 10) / 10); }
  else { from = low; to = SKIES.day; t = clamp01(elevation / 12); }

  const light = (name) => {
    const g = from[name].map((v, i) => lerp(v, to[name][i], t));
    return `rgba(${Math.round(g[0])}, ${Math.round(g[1])}, ${Math.round(g[2])}, ${g[3].toFixed(2)})`;
  };
  return {
    sky: from.sky.map((c, i) => mix(c, to.sky[i], t)),
    ground: mix(from.ground, to.ground, t),
    glow: light('glow'),
    bloom: light('bloom'),
    stars: clamp01((-elevation - 4) / 6) * 0.8,
  };
}
