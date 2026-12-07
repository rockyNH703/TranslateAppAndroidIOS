# Architecture and UI conventions

One Expo (SDK 58, React Native 0.88, New Architecture, React Compiler on) + TypeScript codebase for Android and iOS.
Visual identity: the Glossa translation-app design language (off-white page, white hairline cards, one ink
translation card per screen, a single vermilion accent, Fraunces / Onest / Geist Mono).

## Folder layout

```
src/
  app/                    Expo Router routes. Thin: read params, render a feature screen.
    _layout.tsx           Providers (gesture root, safe area, React Query, theme), onboarding guard, toast host
    (tabs)/               Translate (index), Saved, History, You + the custom tab bar
    translation/[id].tsx  Result detail · choose-language.tsx (modal) · voice.tsx · conversation.tsx
    phrasebook/[id].tsx, phrasebook/new.tsx · settings.tsx · my-languages.tsx · onboarding/*
  features/<feature>/     Screens, feature components and hooks (translate, languages, voice, conversation,
                          history, saved, settings, profile, onboarding)
  components/ui/          The shared component kit (below). components/icons.tsx: the only icon import point.
  components/navigation/  TabBar (Glossa bar with the raised microphone)
  services/api/           Domain types, TranslationService interface, mock + HTTP adapters, HTTP client, errors
  services/speech/        Speech: gateway TTS (expo-audio) with OS-voice fallback, realtime ASR socket + PCM helpers
  services/storage/       SQLite key-value storage for zustand persist (web: localStorage)
  store/                  zustand stores: settings, history, saved, conversation (session), draft (session)
  theme/                  tokens.ts, ThemeProvider (useTheme), makeStyles, fontStyle, font registration
  platform/               haptics
  hooks/, utils/, config/env.ts, lib/queryClient.ts
```

## State: where each concern lives

| Concern | Home |
|---|---|
| Translation results (server state) | TanStack Query (`features/translate/useTranslationQuery.ts`), cancellable, cached |
| Preferences, language pair, onboarding | `useSettings` (persisted, key `settings`) |
| History (typed, voice, conversation) | `useHistory` (persisted, key `history`, newest first, max 500, merge rules in `mergeIntoHistory`) |
| Saved phrases and phrasebooks | `useSaved` (persisted, key `saved`) |
| Face-to-face session | `useConversation` (memory only; finished sessions are recorded to history) |
| Text in the Translate input | `useDraft` (memory; other screens hand text over through it) |
| Secrets / tokens | `services/secureStore.ts` (Keychain / Keystore). Never in zustand, SQLite or the bundle |

Stores hydrate synchronously at launch (SQLite `getItemSync`) so there is no flash of default state.

## Services and the API boundary

- Screens call `getTranslationService()` only (via hooks). It returns the **mock** adapter unless
  `EXPO_PUBLIC_API_MODE=http`.
- `mockTranslationService.ts`: hand-checked sample phrases (en, pt-PT, es, fr, de, it, ja, sv) and an obviously fake
  `[PT] your text` result for anything else. Every mock result has `isDemo: true`, and the UI shows a "Demo" badge.
- `httpTranslationService.ts`: the real adapter. It is intentionally not wired, because the backend docs are not
  available yet and endpoints must not be invented. It throws `ApiError('not_configured')`. See `docs/API_INTEGRATION.md`.
- `httpClient.ts` (`requestJson`): timeout, cancellation, status → `ApiError` mapping, zod validation of every response.
- Errors become copy through `toUserFacingError()` (plain, calm, names the problem and the way out).

## Design tokens (src/theme/tokens.ts)

Glossa roles: background #fbfbfa, surface #fff, surfaceMuted #f1f1ee, text #15171a, border #ebebe7, accent #ef4a23,
accentSoft #fde8e1, success #1f9d6b. Accessibility adjustments, measured: `textMuted` #6b6e75 (Glossa's #80838a is
3.7:1), `accentStrong` #d63b16 for filled buttons, `accentText` for accent-coloured text, `successText` #17805a.
The dark palette is derived from the same roles (Glossa ships light only). Spacing on a 4pt grid; 20pt screen
margins, 16pt card padding, 12pt gaps; radii 22 (cards), 16 (tiles, inputs), pills for chips and buttons.

Type: `Text` variants: `largeTitle` (Fraunces 34), `title` (Fraunces 28), `translation` (Fraunces 26),
`translationSmall`, `heading` (Onest 17/600), `body`, `bodyStrong`, `callout` (Onest 21, source text), `label`,
`caption`, `section` (12pt uppercase label), `mono` (Geist Mono language tags), `button`.
Tones: default, muted, subtle, accent, onInk, onInkMuted, onAccent, onSecondary, success, danger.

## Component kit (src/components/ui)

| Component | Use |
|---|---|
| `Text` | All text. `variant`, `tone`, `weight`, `italic`, `align` |
| `Button` | 56/44/36pt pills: `primary` (ink), `accent` (paid/live action), `outline`, `ghost`, `soft` |
| `IconButton` | 40pt circles (44pt hit area). `label` is required (screen readers) |
| `Card` | White hairline card. `InkCard` = the translation card with the vermilion `CornerBracket` |
| `Chip` | 32pt filter pill, ink when selected. `LanguageTag` = Geist Mono code chip (EN, PT) |
| `ListGroup` + `ListRow` | Rows in one card with inset hairlines (`meta` mono line, title, subtitle, value, chevron) |
| `SectionHeader` | Uppercase section label above a group |
| `Toggle`, `SegmentedControl` | Vermilion switch (with a 3:1 off outline); pill segments |
| `SearchField`, `TextField` | Pill search; labelled field with ink focus outline |
| `Screen`, `ScreenHeader`, `LargeTitleHeader` | Safe areas, margins, tablet column, keyboard avoidance, headers |
| `EmptyState`, `InlineError`, `SkeletonLines` | Empty, error (with retry when retryable) and loading states |
| `showToast()` | Short confirmations, also announced to screen readers |

Styles: `const useStyles = makeStyles((t) => ({ … }))` at module scope, then `const styles = useStyles()`; values come
from tokens and `t.colors`. No inline colour literals, no new component library.

## Rules every screen follows

- **Accessibility:** every control has a role and a label; icon-only buttons pass `label`; targets ≥44pt; contrast
  ≥4.5:1 for text; state is exposed (`selected`, `checked`, `disabled`, `busy`); list rows offer
  `accessibilityActions` for secondary actions (delete, save); Reduce Motion is respected (Reanimated
  `useReducedMotion`); Dynamic Type is allowed (display sizes are capped).
- **States:** loading, error (with recovery), empty and offline/not-configured states are designed, not left blank.
- **Honesty:** nothing pretends to work. Mock results are labelled "Demo"; speech recognition (gateway realtime, or
  the device recognizer in demo mode) reports "unavailable"/"denied"/"busy" truthfully; features waiting for the backend say so.
- **Performance:** FlashList for long lists with memoised rows; no work in render that belongs in a store or hook;
  restrained motion (transform/opacity, interruptible); no new dependencies without the owner's agreement.
- **Platform conventions:** native stack back gestures (iOS) and the Android back button work everywhere; modals use
  native presentation; safe areas on every screen; keyboard never covers the focused input.
- **Copy:** plain, calm, sentence case, short labels, no exclamation marks.
