import { StyleSheet } from 'react-native';

import { useTheme, type Theme } from './ThemeProvider';
import type { ColorScheme } from './tokens';

/** The parameter type of StyleSheet.create, so style literals get the same contextual checking. */
type StylesInput = Parameters<typeof StyleSheet.create>[0];

/**
 * Builds a themed StyleSheet once per colour scheme (two variants at most) instead of on every render.
 *
 * const useStyles = makeStyles((t) => ({ card: { backgroundColor: t.colors.surface } }));
 * function Card() { const styles = useStyles(); … }
 */
export function makeStyles<S extends StylesInput>(factory: (theme: Theme) => S & StylesInput): () => Readonly<S> {
  const cache = new Map<ColorScheme, Readonly<S>>();
  return function useStyles(): Readonly<S> {
    const theme = useTheme();
    const cached = cache.get(theme.scheme);
    if (cached) return cached;
    const styles = StyleSheet.create(factory(theme));
    cache.set(theme.scheme, styles);
    return styles;
  };
}
