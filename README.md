# ¿Cuál puente?

One screen that answers one question: which bridge should I take from Juárez into El Paso right now?

Site: https://cualpuente.com

## What it does

- Names the best bridge for how you cross: general lanes, Ready Lane, SENTRI or on foot.
- Counts the drive to each bridge if you pick a starting area or share your location.
- Lists every bridge, best first, with a bar as long as its line.
- Says how old the reading is, in Spanish or English.
- The background is the sky over El Paso at that hour: dawn, day, sunset or night, worked out from the sun's position.
- Colour carries one meaning only: the dot beside the wait is green, amber or red.

It covers crossing into El Paso only. Nobody publishes live waits for crossing into Juárez.

## How it works

```
index.html            the page
assets/styles.css     layout, type and colour
assets/app.js         rendering, language, the sky
assets/logic.js       picks the bridge (no DOM, testable with Node)
assets/fonts/         Inter Tight, self-hosted (SIL Open Font License)
data/sample.json      a real CBP reading, used only until live data exists
scripts/collect.mjs   reads CBP's feed and keeps the five local crossings
.github/workflows/    runs the collector every 10 minutes
```

The collector saves two things to the `data` branch:

- `latest.json`, which the site reads.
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
