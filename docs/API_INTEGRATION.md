# Translation service integration

The app talks only to the **TranslateApp gateway** (`F:\TranslateAppGateway`, owned by the web/desktop session and
shared by both clients). The gateway holds the OllaLink partner key in server-side configuration; the app never sees it.
Contract: `F:\TranslateAppGateway\contract\api.ts` (v1). Coordination notes: `.claude-coordination/`.

## Configuration

| Variable | Meaning |
|---|---|
| `EXPO_PUBLIC_API_BASE_URL` | Gateway URL (https in release builds). Unset → the app runs its labelled demo adapter. Android emulator against a local gateway: `http://10.0.2.2:8787` (development builds only). |
| `EXPO_PUBLIC_API_MODE` | `auto` (default: gateway when the URL is set) or `mock` (force demo data). |

## What the app does (contract v1)

1. **Session:** `POST /v1/session { client_id, platform, app_version }` → `{ token, expires_in, expires_at }`.
   `client_id` is a random install id (not a secret). The token is kept in the iOS Keychain / Android Keystore,
   refreshed when under 60 s remain, and renewed once after any 401 (`token_expired`, or `unauthorized` for a token the
   gateway can no longer verify). Renewal is compare-and-clear, so overlapping 401s keep the newer session.
   (`src/services/gatewaySession.ts`)
2. **Translate:** `POST /v1/translate { text, target, source? }` with `Authorization: Bearer <token>`; app language
   codes (`pt-BR`, `zh-Hans`) are sent as-is and mapped by the gateway. `source` is omitted for auto-detect; the
   provider does not report the detected language, so the app keeps "Detected language" rather than guessing.
3. **Languages:** `GET /v1/languages` → only entries with `translate: true` are offered in the picker.
4. **Errors:** `{ error: { code, message, retry_after? } }` mapped to calm copy; only transient errors retry.
   (`src/services/api/httpClient.ts`, `errors.ts`, `httpTranslationService.ts`)
5. **Read aloud:** `POST /v1/tts { text, language }` → MP3 (`X-Voice` header), played with expo-audio; at most 5 MB per
   reply, cached (≤200 files) only while history is on, deleted by Clear history / Erase all / history off; falls back
   to the phone's voices on any failure. (`src/services/speech/gatewayTts.ts`, `tts.ts`)
6. **Speech recognition:** `WS /v1/asr/realtime?language=<code>`, subprotocols `verba.v1` + `bearer.<token>`, binary
   PCM16 mono 16 kHz frames (100 ms), `{type:"commit"}` to finish; partial and final transcripts; close codes 1008
   (session, renewed once), 1013 (busy), 1011 (provider). With "Keep speech on this phone" the device recognizer is used
   instead. (`src/services/speech/asrSocket.ts`, `pcm.ts`, `src/features/voice/useGatewaySpeechRecognizer.ts`)

## Verification

- Unit tests with recorded contract shapes: `src/services/api/__tests__/httpTranslationService.test.ts`,
  `src/services/__tests__/gatewaySession.test.ts`, `credentials.test.ts`.
- Live test against a running gateway (which calls real OllaLink):
  `GATEWAY_URL=http://localhost:8787 npx jest src/services/__tests__/gateway.integration.test.ts` →
  8/8 passed on 2026-12-07 against gateway 694c280 (session, languages, en→es, auto→pt-BR, unsupported language,
  voice MP3, live speech transcript from streamed PCM, React Native WebSocket origin).

## Still open

| Item | Today | Needs |
|---|---|---|
| Production | Gateway runs locally only; release builds run in demo mode | Gateway deployment to an HTTPS host (owner hosting, blocker B-6), then `EXPO_PUBLIC_API_BASE_URL` per EAS environment |
| On-device checks | Speech capture and playback verified only in tests and against the local gateway from Node | A real phone or emulator (blocker B-3) |
| Camera/OCR, documents, dictionary, offline | Not built | Out of this build's scope |
