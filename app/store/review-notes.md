# Notes for the reviewers

Paste into App Review Information > Notes. For Google Play, use it if they ask.
Add your own name, phone and email in the contact fields.

### Review notes (4000 bytes)
```text
cuálpuente answers one question for people who cross from Ciudad Juárez, Mexico into El Paso, Texas: which of the five bridges should I take right now? It compares the wait at each bridge for the person's lane, adds the drive, and names one bridge.

NO ACCOUNT is needed. There are no purchases and no ads.

HOW TO TEST FROM ANYWHERE
1. First question: choose "Ready Lane" (or any lane).
2. Second question: choose "Oriente" / "East side". Please pick an area instead of "Use my location": far from Juárez, the drive estimate is very long.
3. The main screen names a bridge. Scroll down for the others and tap one for its details.
4. For English, scroll to the bottom, tap "Acerca de cuálpuente" and choose English. The app opens in English if the device's language is English.

HOW TO TEST AN ALERT (needs a physical device and notifications allowed)
1. On the main screen, choose the lane "A pie" / "On foot". Its lines are usually short.
2. Tap the bridge it recommends, then tap "Avísame cuando baje" / "Tell me when it drops".
3. Choose "1 h". If the current wait is already below that, the notification arrives within about 5 minutes. Tapping it opens that bridge.
If the latest reading is more than 90 minutes old, the alert waits for the next one. Notification permission is requested only when the first alert is set. Alerts are optional and never used for marketing.

PERMISSIONS
Location (while in use, optional) is used only on the device to estimate the drive to each bridge. It is not stored or sent.
Background processing only refreshes the widgets, every 15 minutes at most.
The widget library declares support for Live Activities. This version does not use them.

SOURCE AND INDEPENDENCE
Wait times come from U.S. Customs and Border Protection's public feed: https://bwt.cbp.gov/api/waittimes
CBP updates each bridge about once an hour. The app always shows the time of the reading and says when it is old. cuálpuente is independent and is not affiliated with CBP or any government. This is stated in the app ("Acerca de cuálpuente" / "About cuálpuente") and in the description.

NATIVE APP
All screens are native; there is no web view. Beyond our website, the app offers Home Screen and Lock Screen widgets, and alerts.
```
