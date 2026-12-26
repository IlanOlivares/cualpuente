# ¿Cuál puente?

One screen that answers one question: which bridge should I take between Juárez and El Paso right now?

Site: cualpuente.com (not published yet)

## What it does

- Names the best bridge for how you cross: general lanes, Ready Lane, SENTRI or on foot.
- Counts the drive to each bridge if you pick a starting area or share your location.
- Shows every bridge west to east, with the line drawn as it is: one dot per five minutes.
- Says how old the reading is, in Spanish or English.
- Changes colour with the answer (green for a short line, red for a long one) and with the sun (light by day, dark at night).

Crossing into Juárez has no official live data yet, and the site says so.

## How it works

```
index.html            the page
assets/styles.css     layout, type and colour
assets/app.js         rendering, language, the river drawing
assets/logic.js       picks the bridge (no DOM, testable with Node)
assets/fonts/         Sofia Sans, self-hosted (SIL Open Font License)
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

Useful switches while designing: `?sky=day` or `?sky=night`, `?mode=car|ready|sentri|walk`, `?from=centro|pronaf|misiones|oriente`, `?lang=es|en`, `?dir=south`.

## Data

Wait times come from U.S. Customs and Border Protection's public feed (bwt.cbp.gov), which CBP updates about once an hour. This project is not affiliated with CBP or any government.

Drive times are a rough estimate from straight-line distance, not live traffic.
