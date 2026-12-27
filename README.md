# ¿Cuál puente?

One screen that answers one question: which bridge should I take from Juárez into El Paso right now?

Site: https://cualpuente.com

## What it does

The first screen is the answer and nothing else:

- The best bridge for how you cross: general lanes, Ready Lane, SENTRI or on foot.
- Whether that line is growing or shrinking, and how old the reading is.
- All five bridges in one row. Tap one to see its details.

Below the first screen, for the chosen bridge:

- Today's line as a chart, lanes open, hours and any CBP notice.
- The same bridge by every lane type.
- A starting area or your location, to count the drive to each bridge.
- Share, and Add to Home Screen.

The first screen's colour is the sky over El Paso at that hour (dawn, day, sunset or night), worked out from the sun's position. Colour carries one other meaning only: the dot beside the wait is green, amber or red.

It covers crossing into El Paso only. Nobody publishes live waits for crossing into Juárez.

## How it works

```
index.html            the page
assets/styles.css     layout, type and colour
assets/app.js         rendering, language, the sky
assets/logic.js       picks the bridge (no DOM, testable with Node)
assets/fonts/         Inter Tight, self-hosted (SIL Open Font License)
data/sample.json      a real CBP reading, used only until live data exists
assets/normalize.js   turns CBP's feed into the shape the site uses
scripts/collect.mjs   saves each new reading, for history
.github/workflows/    runs the collector every 10 minutes
```

The page reads CBP's feed directly from the browser, so the answer does not depend on the collector.

The collector saves three things to the `data` branch:

- `latest.json`, the fallback if CBP can't be reached from the browser.
- `recent.json`, the last 60 readings, for the trend and today's chart.
- `history/YYYY-MM.ndjson`, one line per new reading. This is what a future "best time to cross" feature will learn from.

There is no build step and no server. The site is static files.

## Run it locally

```
python3 -m http.server 8000
```

Then open http://localhost:8000/?demo to use the sample reading.

Useful switches while designing: `?sky=dawn|day|sunset|night`, `?mode=car|ready|sentri|walk`, `?from=centro|pronaf|misiones|oriente`, `?lang=es|en`.

## Data

Wait times come from U.S. Customs and Border Protection's public feed (bwt.cbp.gov), which CBP updates about once an hour. This project is not affiliated with CBP or any government.

Drive times are a rough estimate from straight-line distance, not live traffic.
