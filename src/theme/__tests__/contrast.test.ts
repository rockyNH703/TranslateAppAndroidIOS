import { palettes, type ColorScheme, type Palette } from '../tokens';

/** WCAG 2.x relative luminance and contrast ratio. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(foreground: string, background: string): number {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

type Role = keyof Palette;

/** Text pairs the UI actually renders (4.5:1, WCAG 2.2 AA body text). */
const TEXT_PAIRS: readonly [Role, Role][] = [
  ['text', 'background'],
  ['text', 'surface'],
  ['text', 'surfaceMuted'],
  ['textMuted', 'background'],
  ['textMuted', 'surface'],
  ['textMuted', 'surfaceMuted'],
  ['accentText', 'background'],
  ['accentText', 'surface'],
  ['accentText', 'accentSoft'],
  ['successText', 'background'],
  ['successText', 'surface'],
  ['onAccent', 'accentStrong'],
  ['onSecondary', 'secondary'],
  ['onInk', 'ink'],
  ['onInk', 'inkRaised'],
  ['onInkMuted', 'ink'],
  ['onInkMuted', 'inkRaised'],
];

/** Non-text pairs: marks, toggles, focus outlines, icons (3:1, WCAG 1.4.11). */
const UI_PAIRS: readonly [Role, Role][] = [
  ['accent', 'background'],
  ['accent', 'surface'],
  ['accent', 'ink'],
  ['textSubtle', 'surface'],
  ['secondary', 'background'],
];

describe.each(['light', 'dark'] as ColorScheme[])('%s palette contrast', (scheme) => {
  const colors = palettes[scheme];

  it.each(TEXT_PAIRS)('%s on %s is at least 4.5:1', (foreground, background) => {
    expect(contrast(colors[foreground], colors[background])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(UI_PAIRS)('%s on %s is at least 3:1', (foreground, background) => {
    expect(contrast(colors[foreground], colors[background])).toBeGreaterThanOrEqual(3);
  });
});
