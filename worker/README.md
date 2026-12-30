# Collector on Cloudflare

A Worker named `cualpuente` in the owner's Cloudflare account. It replaces the
GitHub Action schedule, which GitHub was not firing. The free plan is enough.

It has three timers (`JOBS` in `src/index.js`), so that each job has its own
share of the free plan's limits: readings and alerts every 5 minutes, drive
times every 15, and the usual day once an hour.

Cloudflare builds and deploys it from this folder on every push to `main`
(Workers & Pages > cualpuente > Settings > Builds, path `worker`, using its own "cualpuente build token"). Readings
live in the KV namespace `cualpuente-data`.

For real drive times, add a secret named `TOMTOM_KEY` under Settings >
Variables and secrets. Without it the Worker still collects wait times and the
site keeps its rough drive estimate.

## Cameras

`/camera/{bridge}` forwards to that bridge's live video on YouTube
(`src/cameras.js`). Santa Fe, Stanton and Zaragoza follow the bridge trust's
fixed addresses, so they keep up by themselves. Puente Libre's video is set by
hand. Anything that can't be found goes to the trust's own page.

## Shared links

`ir.cualpuente.com/{bridge}/{lane}/{code}` (`src/share.js`) is what the Share
button sends. It answers a very small page whose title and picture show that
bridge's wait in the chat, and which sends people on to the site. The link is
made and read in `assets/share.js`. Nothing is kept about who opens one.

The pictures are drawn by `cards.mjs` just before each deploy, about 1,800 files
and 60 MB in a minute or two, and are not in the repository. It needs two
libraries, `fontkit` (our typeface to shapes) and `sharp` (shapes to JPEG),
because the machine that deploys has no browser and no Inter Tight. They are
used only there, never in the Worker. Files on the free plan: 20,000 at most.
Serving them is free and doesn't count as requests.

To try it here: `npm ci`, then `npx wrangler deploy --dry-run`.

## Alerts

`src/alerts.js` keeps the alerts people set in the app and sends them through
the Expo Push Service. The database and the token were set up on 27 December
2026, and "Enhanced security" (step 4) was turned on on 29 December. A real alert
has reached an iPhone before and after that. Without the database alerts are off, and answer 503. To set it up:

1. In Cloudflare, Storage & databases > D1, create a database named
   `cualpuente-alerts`.
2. Open its Console, paste `migrations/0001_alerts.sql` and run it.
3. Copy the database's id into `wrangler.toml` and take the `#` off the lines
   under "Alerts".
4. On expo.dev, create an access token, and turn on "Enhanced security for push
   notifications" so that only this Worker can send. Add the token here as a
   secret named `EXPO_ACCESS_TOKEN` (Settings > Variables and secrets).
5. Push to `main`.

What it stores: the phone's push token and the alert, until it fires, is removed
or 12 hours pass; and the token beside each notification's ticket, until the
push service confirms delivery, a day at most. Addresses are only counted for
the rate limit, not stored.

| Address | |
|---|---|
| `POST /alerts` | `{ bridge, mode, below, lang }`, and `replace` with an alert's id to swap it |
| `GET /alerts` | this phone's alerts |
| `DELETE /alerts/{id}` | removes one |

All three need `Authorization: Bearer <push token>`. The limits (one alert; 5
minutes to 3 hours in steps of 5; 12 hours) are in `FREE`. Plus will change `limitsFor`.
