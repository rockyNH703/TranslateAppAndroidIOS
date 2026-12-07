import { createMockTranslationService, detectLanguageHeuristic } from '../mockTranslationService';

describe('mock translation service', () => {
  const service = createMockTranslationService(0);

  it('translates a sample phrase for real and flags the result as demo data', async () => {
    const result = await service.translate({ text: 'Where is the nearest pharmacy?', source: 'en', target: 'pt-PT' });
    expect(result).toMatchObject({
      text: 'Onde fica a farmácia mais próxima?',
      source: 'en',
      target: 'pt-PT',
      detected: false,
      isDemo: true,
    });
    expect(result.pronunciation).toBeTruthy();
    expect(result.alternatives).toHaveLength(2);
  });

  it('matches sample phrases regardless of case, spacing and closing punctuation', async () => {
    const result = await service.translate({ text: '  where is the NEAREST pharmacy ', source: 'en', target: 'es' });
    expect(result.text).toBe('¿Dónde está la farmacia más cercana?');
  });

  it('translates between two non-English sample languages', async () => {
    const result = await service.translate({ text: 'A conta, por favor', source: 'pt-PT', target: 'ja' });
    expect(result.text).toBe('お会計をお願いします');
    expect(result.pronunciation).toBe('Okaikei o onegaishimasu');
  });

  it('labels anything outside the samples as an obvious placeholder', async () => {
    const result = await service.translate({ text: 'hello world', source: 'en', target: 'pt-PT' });
    expect(result.text).toBe('[PT] hello world');
    expect(result.isDemo).toBe(true);
  });

  it('detects the source language when the request says auto', async () => {
    const result = await service.translate({ text: 'Wo ist der Bahnhof?', source: 'auto', target: 'en' });
    expect(result).toMatchObject({ source: 'de', detected: true, text: 'Where is the train station?' });
  });

  it('returns the text unchanged when source and target are the same', async () => {
    const result = await service.translate({ text: 'Good morning', source: 'en', target: 'en' });
    expect(result.text).toBe('Good morning');
  });

  it('rejects empty text', async () => {
    await expect(service.translate({ text: '   ', source: 'en', target: 'es' })).rejects.toMatchObject({
      code: 'bad_request',
    });
  });

  it('stops when the request is cancelled', async () => {
    const slow = createMockTranslationService(5_000);
    const controller = new AbortController();
    const pending = slow.translate({ text: 'Good morning', source: 'en', target: 'fr' }, { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ code: 'cancelled' });
  });

  it('defers to the bundled catalogue for the language list', async () => {
    await expect(service.listLanguages()).resolves.toBeNull();
  });
});

describe('detectLanguageHeuristic', () => {
  it.each([
    ['ありがとうございます', 'ja'],
    ['감사합니다', 'ko'],
    ['谢谢你', 'zh-Hans'],
    ['Спасибо большое', 'ru'],
    ['¿Dónde está la estación?', 'es'],
    ['Obrigado pela ajuda', 'pt-PT'],
    ['Tack för hjälpen', 'sv'],
    ['Wo ist die Apotheke, bitte?', 'de'],
    ['Where is the station, please?', 'en'],
  ])('recognises %s as %s', (text, language) => {
    expect(detectLanguageHeuristic(text).language).toBe(language);
  });

  it('falls back to English with low confidence when nothing matches', () => {
    expect(detectLanguageHeuristic('xyz qwv')).toEqual({ language: 'en', confidence: 0.3 });
  });
});
