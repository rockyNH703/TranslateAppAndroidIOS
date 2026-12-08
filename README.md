# Translate — Android and iOS app

One React Native + Expo + TypeScript codebase for Android and iOS: type, speak or hold a two-way conversation
across languages. The visual identity follows the Glossa translation-app design language (off-white page, white
hairline cards, one ink translation card per screen, a single vermilion accent, Fraunces / Onest / Geist Mono).
"Translate" and `com.example.translate` are **placeholders**: set the real name and bundle id in `app.config.ts`
before the first store upload (bundle ids cannot change after publishing).

Part of TranslateApp: Codebase 1 (web, Windows, macOS) lives in `F:\TanslateAppWebWinMacos`; both clients use the
same design token names (`src/theme/tokens.ts`) and will use one shared backend gateway that holds the AI provider
credentials (`docs/API_INTEGRATION.md`). Cross-session coordination notes: `.claude-coordination/` (local, git-ignored).

**Source of truth (web-first, owner directive 2026-12-08):** the web app is the master implementation. Product scope,
features and per-platform status live in
[PROJECT_SPEC.md](https://github.com/rockyNH703/TranslateAppWebWinMacos/blob/main/PROJECT_SPEC.md), and the visual
language, tokens and the Android/iOS adaptations in
[DESIGN_SYSTEM.md](https://github.com/rockyNH703/TranslateAppWebWinMacos/blob/main/DESIGN_SYSTEM.md) (§9 lists the
known mobile divergences to re-sync). Read both before changing this app. Mobile UI work is frozen except fixes until
web is marked final in PROJECT_SPEC; no copies of these files are kept here.

## Features

| Area | What it does |
|---|---|
| Translate | Language bar with swap, auto-detect, 5,000-character input, live (debounced, cancellable) translation, copy, share, listen, save, details; loading, error, empty and demo states |
| Languages | Searchable (accent-insensitive) picker with recent and popular languages and a clear selected state; lists only the languages the connected service supports |
| Voice | Live speech recognition with transcript, level waveform, permission and "not available" states, translation and playback |
| Conversation | Face-to-face mode: two speakers, two languages, a panel turned towards the other person, optional read-aloud |
| History | Grouped by day, filters, search, reopen, delete, clear with confirmation, can be turned off |
| Saved | Starred phrases, search, sort, phrasebooks (create, rename, delete, play all) |
| Settings | Languages, voice speed and voice, on-device speech, theme (system / light / dark), privacy (history, erase all data), translation service, about |
| You | Local stats (words this month, day streak, saved phrases), languages, shortcuts |
| Onboarding | Welcome and "Which languages do you use?" setup |

Not in this build: camera/OCR, documents, dictionary, offline language packs, accounts and sync, paywall.

## How translation works today

The app is written against its own service interface (`src/services/api/types.ts`) with two adapters, chosen by
whether the build knows a gateway address (`EXPO_PUBLIC_API_BASE_URL`):

- **Demo adapter (no gateway address):** ten hand-checked travel phrases translate for real in eight languages;
  anything else shows an obvious `[XX] text` placeholder and every result carries a "Demo" badge. Speech uses the
  phone's recogniser and voices.
- **Gateway adapter (gateway address set):** talks to the shared TranslateApp gateway (`F:\TranslateAppGateway`,
  contract v1 in `docs/API_INTEGRATION.md`). The gateway holds the OllaLink partner key server-side and gives the app
  short-lived session tokens, kept in the Keychain / Keystore. Translation, the language list, read-aloud voices
  (MP3, cached on the phone only while history is on) and live speech recognition (16 kHz PCM over a WebSocket) all go
  through it; "Keep speech on this phone" switches recognition back to the phone. The app never contains the key.

Status: the gateway adapter passes the live contract test against a locally running gateway
(`GATEWAY_URL=http://localhost:8787 npx jest src/services/__tests__/gateway.integration.test.ts`: session, languages,
translate, auto-detect, unsupported language, voice MP3, live speech transcript, React Native WebSocket origin). The
gateway is not deployed yet, so release builds run in demo mode until its HTTPS address is set (see EAS below).

## Stack

Expo SDK 58 (React Native 0.88, New Architecture, Hermes, React Compiler) · Expo Router (file routes, custom tab bar) ·
TanStack Query (requests, caching, cancellation) · Zustand (settings, history, saved; persisted to SQLite key-value
storage) · Zod (responses, env, params) · lucide-react-native · Reanimated · FlashList · expo-speech-recognition ·
expo-speech · expo-secure-store.

Starter decision: the Obytes template was inspected and not used as the code base (Expo SDK 54 / RN 0.81, four SDKs
behind, Uniwind/Tailwind, TanStack Form); its patterns were adopted (feature folders, validated env, EAS profiles,
Jest + Testing Library). React Native Paper was not used: Material components would fight the Glossa look and add a
second component system; the app has its own small kit (`src/components/ui`).

## Requirements

- Node.js 22.13+ or 24.3+ (tested with 24.19), npm 11
- Android: JDK 17, Android SDK platform 37, build-tools 37.0.0, NDK 27.1.12297006, CMake 3.22.1 (React Native 0.88).
  On Windows, use the WSL2 build below: native build paths exceed Windows' 260-character limit
- iOS: a Mac with Xcode for local builds, or an Expo account for EAS cloud builds

## Setup

```bash
npm install
cp .env.example .env.local   # optional; public, non-secret settings only
```

## Run (development)

The app uses native modules (speech recognition, SQLite, secure store), so it runs in a **development build**, not
Expo Go:

```bash
npm run android      # build + install a debug app on a connected device/emulator (expo run:android)
npm run ios          # same on a Mac with Xcode (expo run:ios)
npm start            # Metro bundler for an installed development build
npm run web          # browser preview, used only for visual checks (not a shipping target)
```

## Quality checks

```bash
npm run typecheck       # tsc --noEmit
npm run lint            # eslint (expo config, React Compiler rules)
npm test                # Jest + React Native Testing Library
npm run test:coverage   # coverage report in coverage/
npm run check           # typecheck + lint + tests
```

Results of the last full run: `docs/TEST_REPORT.md`.

## Build

### Android on Windows (WSL2, no admin rights needed)

React Native's native build writes object paths longer than 260 characters, which a Windows build only survives with
the admin-only long-paths setting. `scripts/build-android-wsl.sh` builds inside WSL2 instead. It installs its own JDK,
Node and Android SDK/NDK under `/opt/translate-build` (checksum-verified, nothing system-wide), builds a fresh clone of
the committed code (so untracked local files never reach the build) and writes the APK and its SHA-256 to
`build-output/`:

```bash
wsl -d Ubuntu-24.04 -- bash /mnt/f/TranslateAppAndroidIOS/scripts/build-android-wsl.sh
# options: ARCHS=arm64-v8a (phone-only, faster)   EXPO_PUBLIC_API_BASE_URL=https://<gateway> (live build)
```

The first run downloads about 3 GB of tools and dependencies; later runs reuse them.

### Android (local, macOS/Linux)

```bash
npx expo prebuild --platform android        # generates android/ from app.config.ts (git-ignored)
cd android
./gradlew assembleRelease                    # APK → android/app/build/outputs/apk/release/app-release.apk
./gradlew bundleRelease                      # AAB for Google Play → android/app/build/outputs/bundle/release/
```

`-PreactNativeArchitectures=arm64-v8a` makes a smaller phone-only test APK. Local release builds are signed with the
public debug keystore, so anyone could sign an update that replaces them: keep them on your own test devices and give
testers and stores only EAS builds (below), which EAS signs with the project's own credentials.

### Android and iOS with EAS (cloud)

```bash
npx eas-cli@latest login
npx eas-cli@latest build:configure                             # links the project to your Expo account
npx eas-cli@latest build -p android --profile preview          # installable APK
npx eas-cli@latest build -p ios --profile preview-simulator    # iOS Simulator build (no Apple account needed)
npx eas-cli@latest build -p ios --profile production           # App Store build (Apple Developer account)
npx eas-cli@latest build -p android --profile production       # Play Store AAB
npx eas-cli@latest submit -p ios                               # TestFlight / App Store upload
```

To run on your own iPhone without the store: `npx eas-cli@latest device:create`, then an internal iOS build, or a
TestFlight build from the `production` profile.

EAS builds run in demo mode until they know the gateway's address. Once the gateway is deployed over HTTPS, set it
for each environment (it is a public address, not a secret; never put the provider key in the app):

```bash
npx eas-cli@latest env:set --name EXPO_PUBLIC_API_BASE_URL --value https://translate.namahos.com --environment preview --visibility plaintext
npx eas-cli@latest env:set --name EXPO_PUBLIC_API_BASE_URL --value https://translate.namahos.com --environment production --visibility plaintext
```

### iOS (local, macOS only)

```bash
npx expo prebuild --platform ios
npx expo run:ios --configuration Release     # or open ios/*.xcworkspace in Xcode and Archive
```

## Project layout

`docs/ARCHITECTURE.md` describes folders, state, services, tokens, the component kit and conventions. Design reference
captures from the public Glossa pages are kept locally in `design/glossa-reference/` and are git-ignored (not ours to
redistribute; the app re-implements the look in its own code without the kit's images or logo).

## Accessibility and design notes

- WCAG 2.2 AA contrast is unit-tested for every text/background pair in both themes. Two Glossa colours were deepened
  for text: muted text `#6b6e75` (Glossa's `#80838a` is 3.7:1) and accent text/buttons `#c23512` / `#d63b16` (white on
  `#ef4a23` is 3.7:1). Vermilion `#ef4a23` remains the mark colour.
- Dark theme derived from the same roles (Glossa ships light only); follows the system or can be forced.
- Every control has a role and label, targets are at least 44pt, Reduce Motion is honoured, text scales with the
  system font size (display sizes capped to keep layouts intact).

## Security

- No secrets in the repository, the bundle or `EXPO_PUBLIC_*` variables; the OllaLink notes file in the project root
  is git-ignored. AI provider credentials belong to the gateway's server-side configuration only.
- Gateway session tokens are kept in the iOS Keychain / Android Keystore (this device only); release builds accept only
  an HTTPS gateway.
- All responses are validated with Zod; network calls time out and can be cancelled.
- Android permissions: internet, microphone, vibration (storage, overlay and biometric permissions are blocked);
  Android cloud backup is off, so history and saved phrases stay on the phone.
- Links from outside the app can open screens but never start the microphone; Erase all also rebuilds the database
  file and deletes stored speech audio.
- CI on every push (`.github/workflows/ci.yml`): typecheck, lint, tests, `npm audit` (production, high), gitleaks over
  the full history. Audit ledger and decisions: `.claude-coordination/` (local).
