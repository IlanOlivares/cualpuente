# Changelog

One plain line per finished change, newest first, with what it affects: site,
app or server. App changes reach phones with the next build or app update.

## 2027-01-02

- **Brand files:** The PDF in `brand/` is now titled Brand Guidelines, like every other brand's. Same rules, same address. Nothing changes on the site or app.

## 2026-12-30

- **App:** Version 1.0.1 is on the App Store, with the Stanton fix.
- **App (1.0.2):** "Another time" sets the alert for any wait from 5 minutes to 3 hours, with the phone's own picker.
- **Site, app (1.0.2):** Share sends a link whose preview shows that bridge and its wait. Someone new lands on the answer for the shared lane; someone who picked a lane keeps theirs.
- **Server:** The free alert can be for any wait from 5 minutes to 3 hours, in steps of 5. The four of version 1.0 keep working.
- **Server:** `ir.cualpuente.com` answers shared links: the chat shows that bridge and its wait, with the reading's time, and people land on the live answer.

## 2026-12-29

- **App (1.0.2):** The app reads our server first, and CBP only when the server is slow, silent or has stopped. A correction on the server then reaches phones without an update.
- **Server:** `/now.json` gives the reading, the history and the drive times in one answer, with when CBP was last checked. The app will use it after 1.0.1.
- **Site, app, server:** Stanton is SENTRI only going north, so its general and Ready lanes never count, even when CBP files its reading there by mistake. The app needs a new build for this.
- **Site, app, server:** The wrong Stanton readings already saved never count in the usual day, the charts or a saved reading.
- **App:** Version 1.0 is on the App Store, in Mexico and the United States.
- **Site:** On iPhone, Safari offers the app in its own banner, and a bridge's details say that alerts are in the app, with a link to it.
- **Server:** Only our server can send the app's notifications now: Expo refuses any that don't carry its key.

## 2026-12-28

- **Site, app:** The logo opens with its animation: five lines move up and the lit dot reaches the front. Once per visit on the site, and once per start in the app, never when a notification or widget opens it, or with reduced motion on.
- **App:** The splash screen now stays until the first screen is drawn, so no empty screen shows in between.
- **Brand files:** The guideline now covers motion, the sky, screens and files. The full logo comes as SVG, and the logo animation as a video. Nothing changes on the site or app yet.
- **Site, app:** When CBP blanks a bridge ("Update Pending"), its last numbers stay for up to 90 minutes, marked with their own time.
- **Site, app, server:** A bridge that CBP marks closed now says "Cerrado", not "Sin lectura".
- **Server:** `/recent.json` readings carry CBP's own time for each bridge, in a new optional field, `s`.
- **Site, app:** You can keep one bridge as yours. It opens first, on the widgets too, with one line when another saves 30 minutes or more, or when yours has no open lane.
- **Site, app, server:** "See the line live" now opens that bridge's own live video, and Puente Libre has one too.

## 2026-12-27

- **Site, app:** "Where do the times come from?" now says that drive times use TomTom traffic data.
- **Site:** Removed the extra line above the footer.
- **Server:** Readings and alerts, drive times and the usual day now run on separate timers, so a slow job can't stop the alerts.
- **Server:** Alerts are sent even if saving a reading fails.
- **Server:** The usual day is worked out from open lanes only, with less work each hour.
- **App:** "My location" refreshes when you return to the app, and a slow answer no longer loses it.
- **App:** The alerts screen no longer shows an outdated alert.
- **Site:** Published the privacy policy and terms of use, in Spanish and English.
- **Site, app, server:** Readings that CBP posts a little early are dated today, not yesterday.
- **Server:** Turned alerts on.
- **App:** Added the icon, splash screen, About page, language choice and offline messages.
- **App, server:** Added alerts: get told when a bridge drops below a wait you choose.
- **App:** Added Home Screen and Lock Screen widgets.
- **App:** Built the main flow: two questions, the best bridge, the others, and each bridge's details.
- **Site:** Moved wording, chart and sky code into files the app can share, with no visible change.

## 2026-12-26

- **Site:** Smoother scrolling on phones, a smoother chart line and a feedback link.
- **Site, server:** Added tolls, the usual day on the chart, and CBP notices in Spanish.
- **Site:** Shows when a reading last changed, and long waits in hours.
- **Site:** New logo, icons and share images.
- **Site, server:** The server now collects readings and measures drive times with traffic.
- **Site:** Added links to the live bridge cameras.
- **Site:** Separate Spanish and English pages, ready for search and sharing.
- **Site:** Asks how you cross and where you leave from, then remembers it.
- **Site:** First version, redesigned the same day around the sky over El Paso.
