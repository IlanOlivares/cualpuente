// Where a bridge's live video is right now.
//
//   /camera/{bridge}   sends the visitor on to that bridge's video on YouTube
//
// The cameras belong to the Chihuahua bridge trust (Fideicomiso de Puentes
// Fronterizos). Its page gives each camera a fixed address that forwards to the
// video of the moment, so we follow that address when someone taps: a new video
// needs no change here. Each one is the view north, where the line is.

export const PAGE = 'https://www.puentesfronterizos.gob.mx/camaras-en-vivo.php';
const FIXED = 'https://camstreamer.com/embed/';

export const VIEWS = {
  pdn: { fixed: 'RmKKjLTyispBGGbIfFYnNMasTH45jhRs2Wo9Z1nZ' },
  stanton: { fixed: 'iEHyfOkiGPdnvCO4RYCLZTiFJGGk8InzjI3bXEx4' },
  zaragoza: { fixed: 'B3cMCOh60f8wcGEGwRhe3WTc8kFqthAFvUUdxGtE' },
  // The trust's page links this one straight to its video. If it stops being
  // live, copy the new video's id from that page.
  bota: { video: 'mp3RS0y77tY' },
};

const watch = (video) => `https://www.youtube.com/watch?v=${video}`;

// The video's address, or the trust's page when it can't be found.
export async function cameraUrl(id) {
  const view = VIEWS[id];
  if (view.video) return watch(view.video);
  try {
    const res = await fetch(FIXED + view.fixed, { redirect: 'manual', signal: AbortSignal.timeout(4000) });
    const video = /^https:\/\/www\.youtube\.com\/embed\/([\w-]{11})(?:[?/]|$)/.exec(res.headers.get('location') || '');
    return video ? watch(video[1]) : PAGE;
  } catch { return PAGE; }
}

export async function camera(id) {
  if (!Object.hasOwn(VIEWS, id)) return new Response('not found', { status: 404 });
  return new Response(null, { status: 302, headers: { location: await cameraUrl(id), 'cache-control': 'public, max-age=60' } });
}
