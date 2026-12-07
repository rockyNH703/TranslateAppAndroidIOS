import { fromProviderLanguage } from '@/services/api/httpTranslationService';

import { ownValue } from '../ownValue';

const HOSTILE_KEYS = ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf'];

describe('ownValue', () => {
  const table: Readonly<Record<string, string>> = { pt: 'pt-BR' };

  it('returns own entries', () => {
    expect(ownValue(table, 'pt')).toBe('pt-BR');
    expect(ownValue(table, 'xx')).toBeUndefined();
  });

  it.each(HOSTILE_KEYS)('never returns an inherited value for %s', (key) => {
    expect(ownValue(table, key)).toBeUndefined();
  });
});

describe('fromProviderLanguage with codes from the network', () => {
  it.each(HOSTILE_KEYS)('keeps %s as a plain string code', (key) => {
    expect(fromProviderLanguage(key)).toBe(key);
  });
});
