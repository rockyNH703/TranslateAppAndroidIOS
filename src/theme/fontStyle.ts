import { Platform, type TextStyle } from 'react-native';

import { fonts } from './tokens';

export type FontFamily = (typeof fonts)[keyof typeof fonts];
export type FontWeight = '400' | '500' | '600';

/**
 * The static Medium/SemiBold files register under legacy family names ("Onest Medium", …), so iOS resolves them most
 * reliably by PostScript name. Android (fonts embedded with weight definitions in app.config.ts) and web (@font-face
 * rules in fonts.web.ts) resolve family + weight.
 */
const iosPostScript: Record<FontFamily, Partial<Record<FontWeight, string>>> = {
  Fraunces: { '400': 'Fraunces-Regular', '500': 'Fraunces-Medium' },
  Onest: { '400': 'Onest-Regular', '500': 'Onest-Medium', '600': 'Onest-SemiBold' },
  'Geist Mono': { '400': 'GeistMono-Regular', '500': 'GeistMono-Medium' },
};

export function fontStyle(family: FontFamily, weight: FontWeight = '400', italic = false): TextStyle {
  if (Platform.OS === 'ios') {
    if (italic && family === fonts.display) return { fontFamily: 'Fraunces-Italic' };
    return { fontFamily: iosPostScript[family][weight] ?? iosPostScript[family]['400'] };
  }
  return { fontFamily: family, fontWeight: weight, fontStyle: italic ? 'italic' : 'normal' };
}
