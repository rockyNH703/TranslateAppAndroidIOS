import {
  LANGUAGES,
  displayCode,
  getLanguage,
  languageLabel,
  popularLanguages,
  searchLanguages,
  speechLocale,
} from '../catalog';

describe('language catalogue', () => {
  it('has unique codes and a name and endonym for every language', () => {
    const codes = LANGUAGES.map((language) => language.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const language of LANGUAGES) {
      expect(language.name.length).toBeGreaterThan(1);
      expect(language.nativeName.length).toBeGreaterThan(0);
    }
  });

  it('formats codes and labels', () => {
    expect(displayCode('pt-PT')).toBe('PT');
    expect(displayCode('zh-Hans')).toBe('ZH');
    expect(languageLabel('pt-PT')).toBe('Portuguese (Portugal)');
    expect(languageLabel('ja')).toBe('Japanese');
    expect(languageLabel('xx')).toBe('xx');
    expect(getLanguage('ar')?.rtl).toBe(true);
  });

  it('maps languages to speech-engine locales', () => {
    expect(speechLocale('ja')).toBe('ja-JP');
    expect(speechLocale('pt-BR')).toBe('pt-BR');
    expect(speechLocale('zh-Hant')).toBe('zh-TW');
    expect(speechLocale('kk')).toBe('kk');
  });

  it('searches names, endonyms and codes without caring about accents or case', () => {
    expect(searchLanguages('portu').map((language) => language.code)).toEqual(['pt-BR', 'pt-PT']);
    expect(searchLanguages('espanol').map((language) => language.code)).toEqual(['es']);
    expect(searchLanguages('日本').map((language) => language.code)).toEqual(['ja']);
    expect(searchLanguages('  ')).toHaveLength(LANGUAGES.length);
  });

  it('lists popular languages', () => {
    const popular = popularLanguages().map((language) => language.code);
    expect(popular).toContain('en');
    expect(popular).toContain('es');
  });
});
