import { describe, expect, it } from '@jest/globals';

import type { Language } from '@/services/api/types';

import { LANGUAGES } from '../catalog';
import { buildLanguageSections, DETECT_LANGUAGE } from '../languageSections';

const keys = (sections: ReturnType<typeof buildLanguageSections>) => sections.map((section) => section.key);
const codes = (languages: readonly Language[]) => languages.map((language) => language.code);

describe('buildLanguageSections', () => {
  it('offers detection first on the source side only', () => {
    const source = buildLanguageSections({ side: 'source', query: '', recent: [], available: LANGUAGES });
    const target = buildLanguageSections({ side: 'target', query: '', recent: [], available: LANGUAGES });

    expect(keys(source)).toEqual(['detect', 'popular', 'all']);
    expect(source[0]?.data).toEqual([DETECT_LANGUAGE]);
    expect(keys(target)).toEqual(['popular', 'all']);
  });

  it('keeps recent languages in order and drops those that are not available', () => {
    const sections = buildLanguageSections({
      side: 'target',
      query: '',
      recent: ['ja', 'xx', 'pt-PT'],
      available: LANGUAGES.filter((language) => language.code !== 'pt-PT'),
    });

    expect(sections[0]?.key).toBe('recent');
    expect(codes(sections[0]?.data ?? [])).toEqual(['ja']);
  });

  it('sorts all languages by name, then by variant', () => {
    const shuffled = [...LANGUAGES].reverse();
    const all = buildLanguageSections({ side: 'target', query: '', recent: [], available: shuffled }).at(-1);

    expect(all?.data[0]?.name).toBe('Afrikaans');
    const portuguese = codes(all?.data ?? []).filter((code) => code.startsWith('pt'));
    expect(portuguese).toEqual(['pt-BR', 'pt-PT']);
  });

  it('shows only matches while searching, ignoring accents and case', () => {
    const sections = buildLanguageSections({ side: 'source', query: 'FRANCAIS', recent: ['ja'], available: LANGUAGES });

    expect(keys(sections)).toEqual(['results']);
    expect(codes(sections[0]?.data ?? [])).toEqual(['fr']);
  });

  it('returns no sections when nothing matches', () => {
    expect(buildLanguageSections({ side: 'target', query: 'zzzz', recent: [], available: LANGUAGES })).toEqual([]);
  });
});
