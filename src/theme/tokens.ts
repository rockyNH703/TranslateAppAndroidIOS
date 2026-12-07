/**
 * Design tokens. Role names follow the Glossa kit's colour styles (Glossa/background, Glossa/surface, …) so the
 * mobile app and Codebase 1 (web/desktop) can share one vocabulary. Light values are Glossa's; the kit ships no
 * dark mode, so the dark palette is derived (same roles, contrast-checked).
 *
 * Accessibility adjustments (WCAG 2.2 AA), measured:
 * - Glossa text-muted #80838a is 3.67:1 on #fbfbfa → `textMuted` #6b6e75 (4.93:1). The original stays as `textSubtle`
 *   for icons and hairline decoration only (non-text, 3:1 rule).
 * - White on Glossa accent #ef4a23 is 3.70:1 → filled accent buttons and accent-coloured text use `accentStrong`
 *   #d63b16 (4.67:1). #ef4a23 stays the mark colour: corner bracket, active-tab dot, toggles, live states.
 * - Glossa success #1f9d6b is 3.45:1 on white → `successText` #17805a (4.92:1) for text.
 */

export type ColorScheme = 'light' | 'dark';

export interface Palette {
  background: string;
  surface: string;
  surfaceMuted: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  accent: string;
  accentStrong: string;
  accentSoft: string;
  /** Accent-coloured text that passes 4.5:1 on background, surface and accent-soft. */
  accentText: string;
  onAccent: string;
  secondary: string;
  onSecondary: string;
  border: string;
  success: string;
  successText: string;
  successSoft: string;
  danger: string;
  /** The deep card that carries the translation (Glossa's "ink card"). */
  ink: string;
  inkRaised: string;
  onInk: string;
  onInkMuted: string;
  inkBorder: string;
  overlay: string;
  shadow: string;
}

const light: Palette = {
  background: '#fbfbfa',
  surface: '#ffffff',
  surfaceMuted: '#f1f1ee',
  text: '#15171a',
  textMuted: '#6b6e75',
  textSubtle: '#80838a',
  accent: '#ef4a23',
  accentStrong: '#d63b16',
  accentSoft: '#fde8e1',
  accentText: '#c23512',
  onAccent: '#ffffff',
  secondary: '#15171a',
  onSecondary: '#ffffff',
  border: '#ebebe7',
  success: '#1f9d6b',
  successText: '#17805a',
  successSoft: '#e3f4ec',
  danger: '#d63b16',
  ink: '#15171a',
  inkRaised: '#23262b',
  onInk: '#f6f3ec',
  onInkMuted: '#9ea1a8',
  inkBorder: '#15171a',
  overlay: 'rgba(21, 23, 26, 0.45)',
  shadow: '#15171a',
};

const dark: Palette = {
  background: '#101113',
  surface: '#17191c',
  surfaceMuted: '#202226',
  text: '#f3f2ee',
  textMuted: '#a3a6ad',
  textSubtle: '#80838a',
  accent: '#ff6a45',
  accentStrong: '#d63b16',
  accentSoft: '#3a1f17',
  accentText: '#ff7a58',
  onAccent: '#ffffff',
  secondary: '#f3f2ee',
  onSecondary: '#15171a',
  border: '#2a2c30',
  success: '#3ccf91',
  successText: '#3ccf91',
  successSoft: '#163327',
  danger: '#ff6a45',
  ink: '#202328',
  inkRaised: '#2b2e34',
  onInk: '#f3f2ee',
  onInkMuted: '#a3a6ad',
  inkBorder: '#2f3237',
  overlay: 'rgba(0, 0, 0, 0.6)',
  shadow: '#000000',
};

export const palettes: Record<ColorScheme, Palette> = { light, dark };

/** 4px grid. Screen margin 20, card padding 16, gap between cards 12. */
export const space = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const layout = {
  screenMargin: 20,
  cardPadding: 16,
  cardGap: 12,
  /** Minimum touch target (Apple HIG 44pt). */
  minTarget: 44,
  /** Content column cap so tablets and landscape phones don't stretch cards edge to edge. */
  maxContentWidth: 560,
} as const;

export const radii = {
  card: 22,
  tile: 16,
  input: 16,
  pill: 999,
  tag: 8,
} as const;

export const sizes = {
  button: 56,
  iconButton: 40,
  chip: 32,
  row: 60,
  languageBar: 56,
  swap: 40,
  tabBar: 60,
  micButton: 56,
  toggleWidth: 44,
  toggleHeight: 26,
  icon: 20,
  iconSmall: 16,
  iconStroke: 1.6,
} as const;

/** Families are registered under these names on every platform (see app.config.ts and src/theme/fonts.web.ts). */
export const fonts = {
  /** Display and translated text. */
  display: 'Fraunces',
  /** UI and body text. */
  ui: 'Onest',
  /** Language codes and measurements. */
  mono: 'Geist Mono',
} as const;

export type TypeVariant =
  | 'largeTitle'
  | 'title'
  | 'translation'
  | 'translationSmall'
  | 'heading'
  | 'body'
  | 'bodyStrong'
  | 'callout'
  | 'label'
  | 'caption'
  | 'section'
  | 'mono'
  | 'button';

export interface TypeStyle {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  fontWeight: '400' | '500' | '600';
  letterSpacing?: number;
  textTransform?: 'uppercase' | 'none';
}

export const type: Record<TypeVariant, TypeStyle> = {
  largeTitle: { fontFamily: fonts.display, fontSize: 34, lineHeight: 40, fontWeight: '400', letterSpacing: -0.6 },
  title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, fontWeight: '400', letterSpacing: -0.4 },
  translation: { fontFamily: fonts.display, fontSize: 26, lineHeight: 34, fontWeight: '400', letterSpacing: -0.2 },
  translationSmall: { fontFamily: fonts.display, fontSize: 21, lineHeight: 28, fontWeight: '400' },
  heading: { fontFamily: fonts.ui, fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontFamily: fonts.ui, fontSize: 16, lineHeight: 22, fontWeight: '400' },
  bodyStrong: { fontFamily: fonts.ui, fontSize: 16, lineHeight: 22, fontWeight: '500' },
  callout: { fontFamily: fonts.ui, fontSize: 21, lineHeight: 29, fontWeight: '400' },
  label: { fontFamily: fonts.ui, fontSize: 14, lineHeight: 19, fontWeight: '500' },
  caption: { fontFamily: fonts.ui, fontSize: 13, lineHeight: 17, fontWeight: '400' },
  section: {
    fontFamily: fonts.ui,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  mono: { fontFamily: fonts.mono, fontSize: 12, lineHeight: 16, fontWeight: '500', letterSpacing: 0.4 },
  button: { fontFamily: fonts.ui, fontSize: 16, lineHeight: 20, fontWeight: '600' },
};

/** Very soft, offset shadows (Glossa: "white cards with a hairline border and a very soft shadow"). */
export const elevation = {
  card: { shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 10, elevation: 1 },
  raised: { shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.16, shadowRadius: 18, elevation: 6 },
} as const;

export const motion = {
  fast: 140,
  base: 220,
  slow: 320,
} as const;

/** Product limits (5,000 characters per request, as in the Glossa reference). */
export const limits = {
  maxInputChars: 5000,
  historyMax: 500,
  recentLanguagesMax: 6,
  translateDebounceMs: 450,
  /** A typed translation is kept in history once it has been stable this long. */
  historyCommitIdleMs: 2500,
} as const;
