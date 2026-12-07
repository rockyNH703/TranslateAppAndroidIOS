import { describe, expect, it } from '@jest/globals';

import { splitMyLanguages } from '../languageRoles';

describe('splitMyLanguages', () => {
  it('undoes onboarding: spoken languages first, learning ones from the target on', () => {
    expect(splitMyLanguages(['sv', 'en', 'pt-PT', 'ja'], 'pt-PT')).toEqual({
      speak: ['sv', 'en'],
      learn: ['pt-PT', 'ja'],
    });
  });

  it('treats only the main language as spoken when the target does not mark the split', () => {
    expect(splitMyLanguages(['en', 'fr', 'de'], 'es')).toEqual({ speak: ['en'], learn: ['fr', 'de'] });
    expect(splitMyLanguages(['en', 'fr'], 'en')).toEqual({ speak: ['en'], learn: ['fr'] });
  });

  it('handles a single language or none', () => {
    expect(splitMyLanguages(['en'], 'es')).toEqual({ speak: ['en'], learn: [] });
    expect(splitMyLanguages([], 'es')).toEqual({ speak: [], learn: [] });
  });
});
