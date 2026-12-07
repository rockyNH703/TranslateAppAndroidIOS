# Privacy policy: options for the owner (draft, not published)

Prepared 2026-12-07 for TranslateApp (web, Windows, macOS, Android, iOS + the shared gateway). Nothing here is legal
advice; a lawyer should review the chosen text before release. Facts below are what the code does today.

## What data actually flows (facts from the code)

| Data | Where it goes | Kept? |
|---|---|---|
| Text the user types to translate | app → TranslateApp gateway (HTTPS) → OllaLink translation API | Gateway: **not stored**, not logged (logs carry method, path, status, timing). OllaLink: **retention unknown — must be confirmed with OllaLink** |
| Speech (live recognition) | app → gateway (WSS, 16 kHz audio) → OllaLink speech API; or, with "Keep speech on this phone", the phone's own recognizer (Apple/Google; on-device only where supported) | Gateway: not stored. OllaLink / Apple / Google: per their terms |
| Text read aloud | gateway → OllaLink voice API → MP3 back to the app | Phone caches audio only while history is on; deleted by Clear history / Erase all / history off |
| History, saved phrases, settings | stay on the device (SQLite on phones, localStorage on web/desktop) | Until the user clears them; Android cloud backup is off; iOS backups include them (owner decision, SEC-CB2-006) |
| Install id + session token | random id sent to the gateway to get a 15-minute session; token kept in Keychain/Keystore | Gateway keeps no user table |
| IP address | gateway uses it for rate limits and spend caps | Stored only as a keyed hash (HMAC fingerprint) in hourly counters and aggregated security-event counts (30 days), and in Cloudflare's own logs |
| No accounts, no ads, no analytics SDKs, no tracking | — | — |

## Options

**Option A — Short notice + full policy page (recommended for launch).**
In-app first-run notice (one screen: "Text and speech you translate are sent to our service and our AI provider to be
processed; history stays on this device") plus a public policy page at `https://translate.namahos.com/privacy`
covering India DPDP Act 2023 basics: purpose, data categories, processors (OllaLink, Cloudflare, Apple/Google
speech), retention, user rights (access, correction, erasure — mostly self-service since data is on-device), grievance
officer contact, children (no use under 18 without guardian consent, or state the app is not for children).
Needed from you: legal entity name/address, grievance officer name + email, OllaLink's retention/training terms,
target markets.

**Option B — Option A + GDPR/UK GDPR additions** (if EU/UK users are targeted): legal basis (contract/legitimate
interest), international transfers (where OllaLink processes data), DPO/representative if required, supervisory
authority. More work, needed only for EU/UK distribution.

**Option C — Minimal store-only disclosures** (Play data-safety form, App Store privacy labels) without a policy page.
Not recommended: both stores require a privacy policy URL for apps that send user content off the device.

## Store forms (same facts, needed for any option)
- **Google Play data safety:** collected: "Messages/other user-generated content" (text, audio) — processed ephemerally,
  not shared for ads, encrypted in transit, deletion: on-device; app activity: none; device IDs: install id
  (not linked to identity).
- **Apple privacy labels:** "User Content — Audio Data, Other User Content: Used for App Functionality, Not Linked to
  You, Not Used to Track You."

## Draft text skeleton (Option A)
1. Who we are (entity, contact, grievance officer). 2. What the app does with your text and voice (processed to
translate/transcribe/speak; not kept by us). 3. Processors (OllaLink — AI translation and speech; Cloudflare — network
security and delivery; Apple/Google — on-phone speech when you choose it). 4. What stays on your device and how to
delete it (Clear history, Erase all data). 5. Security (encryption in transit, keys held server-side, rate limits).
6. Children. 7. Your rights and how to contact us. 8. Changes to this policy. 9. Effective date.

## What the apps already do toward this
CB2 shows a data-flow note in Settings › Privacy and accurate permission prompts; CB1/CB2 keep history on-device with
erase controls. Still missing in every app: the first-run notice and a link to the policy URL (small change once the
text exists).
