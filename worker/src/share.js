// What a shared link opens: https://ir.cualpuente.com/{bridge}/{lane}/{code}
//
// A very small page. Chats read its title and picture; people go straight on to
// the site. The wait is looked up here, never taken from the link. Nothing is
// kept about who opens it.
//
// It sends people on with a script and a visible link, not with a redirect or a
// refresh: the readers behind chats may follow those and miss the title.

import { BRIDGES, laneFor } from '../../assets/logic.js';
import { OLD_AFTER_MIN, hold, seenAt } from '../../assets/derive.js';
import { SHARE_HOST, cardPath, readShare, shareLink } from '../../assets/share.js';
import { T, clock, waitWords } from '../../assets/strings.js';

const SITE = 'https://cualpuente.com';
const OLD = OLD_AFTER_MIN * 60000;

// The lane's wait and the reading's own time, as the site shows them, or null.
function waitNow({ latest, recent }, bridge, mode, now) {
  const lane = laneFor(hold(latest, recent, now).bridges[bridge], mode);
  if (lane.state !== 'open' || !lane.at) return null;
  const at = lane.held ? lane.at : seenAt(recent, lane.at);
  return now - Date.parse(at) < OLD ? { min: lane.min, at } : null;
}

const page = ({ lang, title, about, url, picture, alt, go, open }) => `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${title}</title>
<meta name="description" content="${about}">
<meta property="og:site_name" content="cuálpuente">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${about}">
<meta property="og:url" content="${url}">
<meta property="og:locale" content="${lang === 'en' ? 'en_US' : 'es_MX'}">
<meta property="og:image" content="${picture}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${alt}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${SITE}/favicon.svg" type="image/svg+xml">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0c1233;font:500 18px system-ui,sans-serif}a{color:#fff;padding:16px}</style>
</head>
<body>
<a href="${go}">${open}</a>
<script>location.replace(${JSON.stringify(go)})</script>
</body>
</html>
`;

// The answer for a shared link, or null if the address isn't one.
export async function share(pathname, env, now = Date.now()) {
  const link = readShare(pathname);
  if (!link) return null;
  const { lang, bridge, mode, at } = link, t = T[lang];
  // A link from another moment shows no wait: the one it was shared for is gone.
  const saved = Math.abs(now - at) < OLD ? JSON.parse(await env.DATA.get('now').catch(() => null) || 'null') : null;
  const wait = saved && waitNow(saved, bridge, mode, now);
  const name = BRIDGES.find((b) => b.id === bridge).name[lang];
  const title = wait
    ? t.cardTitle(name, wait.min <= 2 ? t.noLine.toLowerCase() : waitWords(wait.min, lang), t.lane[mode], clock(wait.at, lang))
    : t.cardPlain;
  const html = page({
    lang, title, about: t.cardAbout, open: t.cardOpen,
    url: shareLink(bridge, mode, lang, at),
    picture: `https://${SHARE_HOST}${wait ? cardPath(lang, bridge, wait.min) : cardPath(lang)}`,
    alt: wait ? title : `cuálpuente. ${t.cardTag}`,
    go: `${SITE}${lang === 'en' ? '/en/' : '/'}?lane=${mode}`,
  });
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=60' } });
}

// Anything else on the links' own address still opens something useful.
export const toSite = (pathname) => Response.redirect(`${SITE}${/^\/en(\/|$)/.test(pathname) ? '/en/' : '/'}`, 302);
