import type { Language, LanguageCode } from '@/services/api/types';

import { popularLanguages, searchLanguages } from './catalog';

export type LanguageSide = 'source' | 'target';

export interface LanguageSection {
  key: string;
  /** Section label; empty for the untitled "Detect language" group. */
  title: string;
  data: readonly Language[];
}

/** Pseudo-language for automatic detection, offered on the source side only. */
export const DETECT_LANGUAGE: Language = { code: 'auto', name: 'Detect language', nativeName: '' };

export interface LanguageSectionsInput {
  side: LanguageSide;
  query: string;
  /** Most recent first (settings.recentLanguages). */
  recent: readonly LanguageCode[];
  /** Languages that can be chosen (the service's list, or the bundled catalogue). */
  available: readonly Language[];
}

function byName(a: Language, b: Language): number {
  return a.name.localeCompare(b.name) || (a.variant ?? '').localeCompare(b.variant ?? '');
}

/**
 * Picker sections: Detect (source side), Recent, Popular, All A–Z; or only the matches while searching (accent- and
 * case-insensitive). Recent languages the service cannot translate are left out.
 */
export function buildLanguageSections({ side, query, recent, available }: LanguageSectionsInput): LanguageSection[] {
  const all = [...available].sort(byName);
  if (query.trim()) {
    const matches = searchLanguages(query, all);
    return matches.length > 0 ? [{ key: 'results', title: 'Results', data: matches }] : [];
  }

  const byCode = new Map(available.map((language) => [language.code, language]));
  const recentLanguages = recent.flatMap((code) => byCode.get(code) ?? []);
  const sections: LanguageSection[] = [];
  if (side === 'source') sections.push({ key: 'detect', title: '', data: [DETECT_LANGUAGE] });
  if (recentLanguages.length > 0) sections.push({ key: 'recent', title: 'Recent', data: recentLanguages });
  const popular = popularLanguages(all);
  if (popular.length > 0) sections.push({ key: 'popular', title: 'Popular', data: popular });
  sections.push({ key: 'all', title: 'All languages', data: all });
  return sections;
}
