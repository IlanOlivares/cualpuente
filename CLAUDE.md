# Working on cuálpuente

Claude owns all the code here: the website, the app and the server. The owner,
Ilan, decides on the product, accounts and money.

This repository is public. Keep keys, private plans and personal details out of
every file, commit message and log.

## What each folder is

| Folder | What it is | More |
|---|---|---|
| root, `en/`, `privacidad/`, `terminos/` | The website's pages, served by GitHub Pages | `README.md` |
| `assets/` | The website's code, styles, fonts and icons, and the shared files below | `README.md` |
| `app/` | The iPhone and Android app (Expo) | `app/README.md` |
| `app/store/` | Store listings, pictures, privacy answers, review notes | `app/store/README.md` |
| `worker/` | The server (Cloudflare Worker): collects readings, sends alerts | `worker/README.md` |
| `scripts/` | Write the pages and brand files; the backup collector | `README.md` |
| `tests/` | Tests for the shared files, the app and the server | |
| `brand/` | Logo files and the brand guideline | |
| `data/` | A sample reading for designing the site | |

Some pages are written by scripts. Do not edit them by hand:

- `index.html` and `en/index.html`: `node scripts/build-pages.mjs`
- The privacy and terms pages: `node scripts/build-legal.mjs`

## Shared files

| File | Site | App | Server |
|---|---|---|---|
| `assets/logic.js` (bridges, ranking, tolls) | yes | yes | yes |
| `assets/normalize.js` (reads CBP's feed) | yes | yes | yes |
| `assets/strings.js` (all wording, formats) | yes | yes | yes |
| `assets/derive.js` (trend, usual day, chart) | yes | yes | yes |
| `assets/sky.js` (sky colours) | yes | yes | no |
| `assets/logo-motion.js` (the logo's opening animation) | yes | yes | no |
| `assets/share.js` (shared links and their pictures' addresses) | yes | yes | yes |

- Check a change to a shared file on both the site and the app, in Spanish and
  English. If the server uses the file, its tests must pass too.
- The app keeps its own copy inside each build. A shared change reaches the site
  and server on push, but phones only with the next build or app update.
- The questions and answers in About are in `assets/strings.js` and in
  `scripts/build-pages.mjs`. Change both, then rebuild the pages.

## Every change

1. **Before starting:** `git pull --ff-only`.
2. **Work in progress goes on a branch.** Pushing to `main` publishes the website
   and deploys the server, so push only finished work.
3. **Check it:**
   - `npm test`
   - `cd app && npm run typecheck`, if the app or a shared file changed
   - Site: `python3 -m http.server 8000`, then open `http://localhost:8000/?demo`
   - App: `cd app && npm run ios`
4. **Add a line to `CHANGELOG.md`:** the date, what it affects, and what changed.
5. **Before pushing:** pull again and run the tests again.
6. **After pushing:** confirm that the site and the server's addresses answer.

## Installed apps keep using the server

People do not all update, so every released version must keep working. Add to the
server's responses; never rename, remove or change the meaning of what an older
version reads. That covers:

- `/now.json`, `/latest.json`, `/recent.json`, `/drive.json`, `/typical.json` and
  `/notices.json`: their addresses, fields and time formats
- `/camera/{bridge}`: its address, and that it forwards to a page that opens
- `/alerts`: its methods, fields, error answers and `Authorization` header
- The bridge, lane, area and lane-state ids in `assets/logic.js` and
  `assets/normalize.js`
- The link inside a notification, `/bridge/{id}?lane={lane}`
- The server's own address
- `ir.cualpuente.com/{bridge}/{lane}/{code}`, also with `/en` in front, and its
  pictures: a shared link must always open something useful

New fields must be optional: an older app ignores them, and a newer app must
work without them.

## Ask Ilan first

- Submitting a build to a store
- Publishing an app update
- Changing prices
- Deleting data
- Adding a paid or third-party service
- Changing DNS or account settings

Never ask for a key or password in the chat. Say exactly where to enter it: for
the server, Cloudflare > Workers & Pages > cualpuente > Settings > Variables and
secrets.

## Decisions already made

Do not reopen these without being asked.

**Product**
- One question: which bridge from Juárez into El Paso, right now? That direction only.
- CBP updates about once an hour. Never imply the times are fresher than that.
- When CBP blanks a bridge, its last numbers stay for up to 90 minutes, always with
  their own time. Alerts never fire on them.
- Stanton northbound is SENTRI only, whatever CBP's feed says. A number CBP puts in
  another lane there never counts, not even as SENTRI's.
- No accounts, ads or tracking in the app. Location stays on the phone.
- Spanish first, English second.
- A shared link never holds the wait or where the person starts. The server looks
  the wait up, and shows none once the link is 90 minutes old.
- Someone can keep one bridge as theirs, free. We name another only when it saves
  30 minutes or more, because we don't know the drive on the El Paso side.

**Brand**
- The name is `cuálpuente`: one word, lowercase, with the accent.
- Follow `brand/cualpuente-brand-guideline.pdf`. Use the logo files; never redraw them.
- Inter Tight is the only typeface. The background is the sky over El Paso.
- Green, amber and red mean the length of the line, and nothing else.
- One answer per screen: no cards, shadows or decoration.

**Free and Plus**
- Free: the answer, the other bridges, bridge details, the widgets, and one alert
  at a time (any wait from 5 minutes to 3 hours, in steps of 5, lasting up to 12
  hours).
- What is free stays free, and the main screen never asks for payment.
- Plus is a later paid option that adds more to alerts. The server enforces the
  limits, not the app.

**Release order**
1. 1.0: the free app, on iPhone first, then Android.
2. 1.1: Plus.

Plus's price, full contents and later plans are not public. Ask Ilan for the
private brief, and do not copy it here.
