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
   refreshed when under 60 s remain, and renewed once after a `401 token_expired`. (`src/services/gatewaySession.ts`)
2. **Translate:** `POST /v1/translate { text, target, source? }` with `Authorization: Bearer <token>`; app language
   codes (`pt-BR`, `zh-Hans`) are sent as-is and mapped by the gateway. `source` is omitted for auto-detect; the
   provider does not report the detected language, so the app keeps "Detected language" rather than guessing.
3. **Languages:** `GET /v1/languages` → only entries with `translate: true` are offered in the picker.
4. **Errors:** `{ error: { code, message, retry_after? } }` mapped to calm copy; only transient errors retry.
   (`src/services/api/httpClient.ts`, `errors.ts`, `httpTranslationService.ts`)

## Verification

- Unit tests with recorded contract shapes: `src/services/api/__tests__/httpTranslationService.test.ts`,
  `src/services/__tests__/gatewaySession.test.ts`, `credentials.test.ts`.
- Live test against a running gateway (which calls real OllaLink):
  `GATEWAY_URL=http://localhost:8787 npx jest src/services/__tests__/gateway.integration.test.ts` →
  5/5 passed on 2026-12-07 (session, languages, en→es, auto→pt-BR, unsupported language).

## Not yet wired (next tasks)

| Feature | Today | Next |
|---|---|---|
| Speech-to-text | Device recogniser (iOS Speech / Android SpeechRecognizer) | Gateway `WS /v1/asr/realtime` (Nemotron streaming, 16 kHz PCM16 frames) — needs a native PCM capture module (task M-4) |
| Read aloud | OS voices (expo-speech) | Gateway `POST /v1/tts` (Phonon / Paradee / Maya / VoxCPM2) + audio playback (task M-5) |
| Production | Gateway runs locally only | Gateway deployment to an HTTPS host (owner hosting; blocker B-6) |
| Camera/OCR, documents, dictionary, offline | Not built | Out of this build's scope |
