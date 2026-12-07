import { PHRASEBOOK_TITLE_MAX, phraseKey, useSaved } from '../saved';

const phrase = {
  source: 'en',
  target: 'pt-PT',
  sourceText: 'The bill, please',
  translatedText: 'A conta, por favor',
};

describe('saved store', () => {
  afterEach(() => useSaved.setState({ phrases: [], phrasebooks: [] }));

  it('toggles a phrase on and off', () => {
    expect(useSaved.getState().toggle(phrase)).toBe(true);
    expect(useSaved.getState().phrases).toHaveLength(1);
    expect(useSaved.getState().toggle({ ...phrase, sourceText: 'the bill, please.' })).toBe(false);
    expect(useSaved.getState().phrases).toHaveLength(0);
  });

  it('keys phrases by pair and normalised text', () => {
    expect(phraseKey('en', 'pt-PT', ' The bill, please! ')).toBe(phraseKey('en', 'pt-PT', 'the bill, please'));
    expect(phraseKey('en', 'pt-PT', 'Hello')).not.toBe(phraseKey('en', 'es', 'Hello'));
  });

  it('creates phrasebooks with a clean title and refuses an empty one', () => {
    expect(useSaved.getState().createPhrasebook('   ', 'pt-PT')).toBeNull();
    const book = useSaved.getState().createPhrasebook('  Lisbon   trip ', 'pt-PT');
    expect(book?.title).toBe('Lisbon trip');
    const long = useSaved.getState().createPhrasebook('x'.repeat(80), 'ja');
    expect(long?.title).toHaveLength(PHRASEBOOK_TITLE_MAX);
  });

  it('files, renames and deletes phrasebooks without losing phrases', () => {
    const book = useSaved.getState().createPhrasebook('Lisbon', 'pt-PT');
    useSaved.getState().toggle(phrase);
    const saved = useSaved.getState().phrases[0];
    useSaved.getState().movePhrase(saved?.id ?? '', book?.id ?? null);
    expect(useSaved.getState().phrases[0]?.phrasebookId).toBe(book?.id);

    useSaved.getState().renamePhrasebook(book?.id ?? '', 'Lisbon in May');
    expect(useSaved.getState().phrasebooks[0]?.title).toBe('Lisbon in May');

    useSaved.getState().deletePhrasebook(book?.id ?? '');
    expect(useSaved.getState().phrasebooks).toHaveLength(0);
    expect(useSaved.getState().phrases[0]?.phrasebookId).toBeNull();
  });
});
