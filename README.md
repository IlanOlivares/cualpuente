# ¿Cuál puente?

One screen that answers one question: which bridge should I take from Juárez into El Paso right now?

Site: https://cualpuente.com

## What it does

On a first visit it asks two things, once, because both change the answer: how you cross (general lanes, Ready Lane, SENTRI or on foot) and where in Juárez you are leaving from. Both are remembered and can be changed from the top of the screen.

Then, on every visit:

- The best bridge, with the wait on a green, amber or red background.
- The drive to that bridge, whether the line is growing or shrinking, and how old the reading is.
- The other bridges, each with one total. Tap one for today's chart, lanes open, hours and any CBP notice.
- Share, and Add to Home Screen.

Times are estimates and are labelled as such under the answer and in the footer.

The first screen's colour is the sky over El Paso at that hour (dawn, day, sunset or night), worked out from the sun's position. Colour carries one other meaning only: how long the line is.

It covers crossing into El Paso only. Nobody publishes live waits for crossing into Juárez.

## How it works

```
index.html            the page
assets/styles.css     layout, type and colour
assets/app.js         rendering
assets/strings.js     every word in Spanish and English, and the formatters
assets/derive.js      the trend, the usual day, the shape of the chart
assets/sky.js         the sky palettes and how they blend
assets/logo-motion.js the logo's opening animation, as numbers
assets/share.js       the links people share, and their pictures' addresses
assets/logic.js       picks the bridge (no DOM, testable with Node)
assets/fonts/         Inter Tight, self-hosted (SIL Open Font License)
data/sample.json      a real CBP reading, used only until live data exists
assets/normalize.js   turns CBP's feed into the shape the site uses
worker/               collects readings on a timer and sends the app's alerts
scripts/collect.mjs   a manual backup of the collector
.github/workflows/    runs that backup, by hand only
```

The page reads CBP's feed directly from the browser, so the answer does not depend on the collector.

The Worker in `worker/` keeps the history (see below). The backup collector saves
three things to the `data` branch instead:

- `latest.json`, the fallback if CBP can't be reached from the browser.
- `recent.json`, the last 60 readings, for the trend and today's chart.
- `history/YYYY-MM.ndjson`, one line per new reading. This is what a future "best time to cross" feature will learn from.

There is no build step. The site is static files.

## Run it locally

```
python3 -m http.server 8000
```

Then open http://localhost:8000/?demo to use the sample reading.

Useful switches while designing: `?sky=dawn|day|sunset|night`, `?mode=car|ready|sentri|walk`, `?from=centro|pronaf|misiones|oriente`, `?lang=es|en`.

## Tests

`npm install`, then `npm test`. They cover the modules shared by the site, the
collector and the app: `logic.js`, `normalize.js`, `strings.js`, `derive.js`,
`sky.js`, `logo-motion.js` and `share.js`. The site itself needs none of this to run.

## The app

`app/` is the iPhone and Android app, built with Expo on the same modules. See
`app/README.md`. The site does not use that folder.

## Data

Wait times come from U.S. Customs and Border Protection's public feed (bwt.cbp.gov), which CBP updates about once an hour. This project is not affiliated with CBP or any government.

Drive times come from live traffic (TomTom) while the Worker's figures are under
45 minutes old, and otherwise from straight-line distance.

## Pages and search

`index.html` (Spanish, `/`) and `en/index.html` (English, `/en/`) are written
by `node scripts/build-pages.mjs` from `scripts/page.template.html`. Edit the
template or the strings in the script, then run it; do not edit the two pages
by hand. Titles, descriptions, canonical and hreflang links, share images
(`assets/og-es.jpg`, `assets/og-en.jpg`) and structured data live there.
`robots.txt` and `sitemap.xml` sit at the root.

## Collector on Cloudflare

`worker/` holds the Cloudflare Worker that collects on a five-minute timer,
measures real drive times and sends the app's alerts. Cloudflare deploys it on
every push to `main`. See `worker/README.md`.

## Brand

The logo is the mark (five lines of cars at the border, the shortest one lit)
followed by the wordmark `cuálpuente`, one word, lowercase, in Inter Tight 600
with `cuál` lighter. `node scripts/build-brand.mjs` writes the mark files in
`brand/` and `favicon.svg` from one definition. The PNG logos in `brand/`, the
app icons in `assets/icons/` and the share images `assets/og-*.jpg` are rendered
from that same definition.

In the site header the lit dot takes the colour of the current best wait
(green, amber or red). Everywhere else it is the sunset peach `#ffc27a` on dark
and `#e07a2f` on white.

## Tolls, the usual day and notices

- Tolls on the Juárez side are fixed figures in `assets/logic.js` (`TOLLS`), from the rates of 30 Nov 2026. Update them there when the bridge trust changes its rates.
- The Worker puts the reading, the history and the drive times together in `/now.json`, with `checked`, the last time CBP answered it (at most about ten minutes ago while all is well). The app reads it first.
- The Worker builds `/typical.json` every hour from the last four weeks of readings: the usual wait per hour for weekdays, Saturdays and Sundays. The page shows it only after three such days exist.
- The Worker keeps a Spanish version of CBP's notices in `/notices.json`, written by a language model on Cloudflare and marked on the page as automatic.
