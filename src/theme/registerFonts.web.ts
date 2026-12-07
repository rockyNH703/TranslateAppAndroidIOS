import { Asset } from 'expo-asset';

/**
 * Web build (visual QA only): register each face under its family name with a real weight, matching what the
 * native builds resolve, so `fontFamily: 'Onest', fontWeight: '500'` renders Onest Medium everywhere.
 */
const FACES: readonly [family: string, weight: number, style: 'normal' | 'italic', module: number][] = [
  ['Fraunces', 400, 'normal', require('@expo-google-fonts/fraunces/400Regular/Fraunces_400Regular.ttf')],
  ['Fraunces', 500, 'normal', require('@expo-google-fonts/fraunces/500Medium/Fraunces_500Medium.ttf')],
  ['Fraunces', 400, 'italic', require('@expo-google-fonts/fraunces/400Regular_Italic/Fraunces_400Regular_Italic.ttf')],
  ['Onest', 400, 'normal', require('@expo-google-fonts/onest/400Regular/Onest_400Regular.ttf')],
  ['Onest', 500, 'normal', require('@expo-google-fonts/onest/500Medium/Onest_500Medium.ttf')],
  ['Onest', 600, 'normal', require('@expo-google-fonts/onest/600SemiBold/Onest_600SemiBold.ttf')],
  ['Geist Mono', 400, 'normal', require('@expo-google-fonts/geist-mono/400Regular/GeistMono_400Regular.ttf')],
  ['Geist Mono', 500, 'normal', require('@expo-google-fonts/geist-mono/500Medium/GeistMono_500Medium.ttf')],
];

let registered = false;

export function registerFonts(): void {
  if (registered || typeof document === 'undefined') return;
  registered = true;
  const css = FACES.map(
    ([family, weight, style, module]) =>
      `@font-face{font-family:'${family}';src:url('${Asset.fromModule(module).uri}') format('truetype');` +
      `font-weight:${weight};font-style:${style};font-display:block}`,
  ).join('\n');
  const element = document.createElement('style');
  element.setAttribute('data-app-fonts', '');
  element.textContent = css;
  document.head.appendChild(element);
}
