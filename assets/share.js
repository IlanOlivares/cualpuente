// The link people share, and how it is read back. No DOM and no network.
//
//   https://ir.cualpuente.com/{bridge}/{lane}/{code}      English: /en in front
//
// `code` is the five minutes it was shared in, date included, so every link is
// new to the apps that keep previews. The wait is never in the link: the server
// looks it up, so nobody can make a false card. Nor is where the person starts.

import { BRIDGES, MODES } from './logic.js';

export const SHARE_HOST = 'ir.cualpuente.com';
const SLOT = 5 * 60000;

export const shareLink = (bridge, mode, lang, now = Date.now()) =>
  `https://${SHARE_HOST}${lang === 'en' ? '/en' : ''}/${bridge}/${mode}/${Math.floor(now / SLOT).toString(36)}`;

// { lang, bridge, mode, at }, or null for anything we did not make.
export function readShare(pathname) {
  const [, en, bridge, mode, code] = /^(\/en)?\/([a-z-]+)\/([a-z]+)\/([1-9a-z][0-9a-z]{4})\/?$/.exec(pathname) || [];
  if (!BRIDGES.some((b) => b.id === bridge) || !MODES.includes(mode)) return null;
  return { lang: en ? 'en' : 'es', bridge, mode, at: parseInt(code, 36) * SLOT };
}

// Where its picture is: one for each bridge, language and minute, and a plain
// one in each language. worker/cards.mjs draws them; the longest wait is 3 hours.
export const CARD_MOST = 180;
export const cardPath = (lang, bridge, min) => (bridge && min <= CARD_MOST
  ? `/card/${lang}/${bridge}-${min <= 2 ? 0 : min}.jpg` : `/card/${lang}/plain.jpg`);
