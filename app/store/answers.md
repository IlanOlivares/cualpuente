# Answers for the stores

For version 1.0. Check them again for 1.1: subscriptions add purchase history.

## What leaves the phone

| What | When | Goes to | Kept |
|---|---|---|---|
| Push token: the key that lets us notify that phone | Only when someone sets an alert | Our server on Cloudflare. Expo, Apple or Google deliver the notification | Until the alert fires, is removed or 12 hours pass; then a day at most, to confirm delivery |
| The alert: bridge, lane, minutes, language | Same | Our server | Until it fires, is removed or 12 hours pass |
| An identifier of this installation of the app | Same | Expo, to create the push token | By Expo |
| The internet address every request carries | Always | CBP and Cloudflare, as with any website | Not by us. Counted for a minute to stop abuse |

Location never leaves the phone. There are no accounts, ads or analytics.
Cloudflare's database keeps its own recovery copies, 7 days on the free plan and
30 on the paid one. The policy says so.

## App Store: App Privacy

- Do you or your partners collect data from this app? **Yes**

| Data type | Used for | Linked to the person | Used to track |
|---|---|---|---|
| Identifiers > Device ID | App Functionality | No | No |
| Other Data > Other Data Types (the alert) | App Functionality | No | No |

- Everything else, location included: **not collected**. Apple counts only what
  leaves the phone.
- "Not linked" is a judgement: we hold no name, account or anything else to join
  the token to. If you prefer the most cautious answer, say "Linked" and change it
  in `app.json` too, so that both agree.

## Google Play: Data safety

- Does the app collect or share required user data types? **Yes**
- Is all of it encrypted in transit? **Yes**
- Ways to create an account: **none**
- Can people request deletion? **Yes**: removing the alert in the app deletes it,
  and everything is deleted automatically well within 90 days.

| Data type | Collected | Shared | Ephemeral | Required or optional | Purpose |
|---|---|---|---|---|---|
| Device or other IDs | Yes | No | No | Optional | App functionality |
| App activity > Other actions (the alert) | Yes | No | No | Optional | App functionality |

"Shared" is No because Cloudflare, Expo and Google's messaging work for us as
service providers, which Google does not count. Location: **not collected**, it
is used only on the phone.

## Google Play: other declarations

| Question | Answer |
|---|---|
| Privacy policy | https://cualpuente.com/privacidad/ |
| Ads | No |
| App access | Everything is available without signing in |
| Advertising ID | Not used |
| Target age | 13 and over. Not designed for children |
| News app | No |
| Government app | No. Not made by or for a government. The description and "Acerca de" name CBP as the source, link to it and say the app is independent |
| Financial features, health | None |

## Age rating

- **App Store:** "None" or "No" to everything. That includes unrestricted web
  access (links open in the browser, outside the app), user content, messaging
  and advertising. Expected result: 4+.
- **Google Play (IARC):** a utility app; "No" to everything, including sharing
  the person's location with others. Expected result: everyone.

## Other App Store questions

| Question | Answer |
|---|---|
| Encryption | Only the phone's standard HTTPS, which is exempt. You make this declaration |
| Third-party content | Yes: public wait times from CBP |
| Sign-in needed | No |
| Copyright | 2026 and your legal name |
| Countries | Mexico and the United States to begin with |
