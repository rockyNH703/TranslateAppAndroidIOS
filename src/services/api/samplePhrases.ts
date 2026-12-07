import type { Alternative, LanguageCode } from './types';

/**
 * Development sample data for the mock adapter: a small, hand-checked travel phrasebook so screens can be exercised
 * with realistic content. Anything outside this list gets an obviously fake "[XX] text" result (see the mock adapter).
 */
export interface SampleTranslation {
  text: string;
  pronunciation?: string;
  alternatives?: Alternative[];
}

export type SamplePhrase = Partial<Record<LanguageCode, SampleTranslation>> & { en: SampleTranslation };

export const SAMPLE_PHRASES: readonly SamplePhrase[] = [
  {
    en: { text: 'Where is the nearest pharmacy?' },
    'pt-PT': {
      text: 'Onde fica a farmácia mais próxima?',
      pronunciation: 'ON-deh FEE-ka a far-MA-sya mysh PRO-see-ma',
      alternatives: [
        { text: 'Onde é a farmácia mais perto?', note: 'Everyday, also common in Brazil' },
        { text: 'Há alguma farmácia aqui perto?', note: 'Is there a pharmacy near here?' },
      ],
    },
    es: {
      text: '¿Dónde está la farmacia más cercana?',
      alternatives: [{ text: '¿Hay una farmacia por aquí?', note: 'Is there a pharmacy around here?' }],
    },
    fr: { text: 'Où est la pharmacie la plus proche ?' },
    de: { text: 'Wo ist die nächste Apotheke?' },
    it: { text: 'Dov’è la farmacia più vicina?' },
    ja: { text: '一番近い薬局はどこですか？', pronunciation: 'Ichiban chikai yakkyoku wa doko desu ka?' },
    sv: { text: 'Var ligger närmaste apotek?' },
  },
  {
    en: { text: 'Thank you for your help' },
    'pt-PT': {
      text: 'Obrigado pela ajuda',
      alternatives: [{ text: 'Obrigada pela ajuda', note: 'When the speaker is a woman' }],
    },
    es: { text: 'Gracias por tu ayuda', alternatives: [{ text: 'Gracias por su ayuda', note: 'Formal' }] },
    fr: { text: 'Merci pour votre aide' },
    de: { text: 'Danke für Ihre Hilfe', alternatives: [{ text: 'Danke für deine Hilfe', note: 'Informal' }] },
    it: { text: 'Grazie per l’aiuto' },
    ja: { text: '助けていただき、ありがとうございます', pronunciation: 'Tasukete itadaki, arigatō gozaimasu' },
    sv: { text: 'Tack för hjälpen' },
  },
  {
    en: { text: 'The bill, please' },
    'pt-PT': { text: 'A conta, por favor' },
    es: { text: 'La cuenta, por favor' },
    fr: { text: 'L’addition, s’il vous plaît' },
    de: { text: 'Die Rechnung, bitte' },
    it: { text: 'Il conto, per favore' },
    ja: { text: 'お会計をお願いします', pronunciation: 'Okaikei o onegaishimasu' },
    sv: { text: 'Notan, tack' },
  },
  {
    en: { text: 'Do you speak English?' },
    'pt-PT': { text: 'Fala inglês?' },
    es: { text: '¿Habla inglés?' },
    fr: { text: 'Parlez-vous anglais ?' },
    de: { text: 'Sprechen Sie Englisch?' },
    it: { text: 'Parla inglese?' },
    ja: { text: '英語を話せますか？', pronunciation: 'Eigo o hanasemasu ka?' },
    sv: { text: 'Pratar du engelska?' },
  },
  {
    en: { text: 'How much does a ticket cost?' },
    'pt-PT': { text: 'Quanto custa um bilhete?' },
    es: { text: '¿Cuánto cuesta un billete?' },
    fr: { text: 'Combien coûte un billet ?' },
    de: { text: 'Wie viel kostet eine Fahrkarte?' },
    it: { text: 'Quanto costa un biglietto?' },
    ja: { text: '切符はいくらですか？', pronunciation: 'Kippu wa ikura desu ka?' },
    sv: { text: 'Hur mycket kostar en biljett?' },
  },
  {
    en: { text: 'A table for two, please' },
    'pt-PT': { text: 'Uma mesa para dois, por favor' },
    es: { text: 'Una mesa para dos, por favor' },
    fr: { text: 'Une table pour deux, s’il vous plaît' },
    de: { text: 'Einen Tisch für zwei, bitte' },
    it: { text: 'Un tavolo per due, per favore' },
    ja: { text: '2名でお願いします', pronunciation: 'Nimei de onegaishimasu' },
    sv: { text: 'Ett bord för två, tack' },
  },
  {
    en: { text: 'I have an allergy' },
    'pt-PT': { text: 'Tenho uma alergia' },
    es: { text: 'Tengo una alergia' },
    fr: { text: 'J’ai une allergie' },
    de: { text: 'Ich habe eine Allergie' },
    it: { text: 'Ho un’allergia' },
    ja: { text: 'アレルギーがあります', pronunciation: 'Arerugī ga arimasu' },
    sv: { text: 'Jag har en allergi' },
  },
  {
    en: { text: 'Can I pay by card?' },
    'pt-PT': { text: 'Posso pagar com cartão?' },
    es: { text: '¿Puedo pagar con tarjeta?' },
    fr: { text: 'Puis-je payer par carte ?' },
    de: { text: 'Kann ich mit Karte bezahlen?' },
    it: { text: 'Posso pagare con la carta?' },
    ja: { text: 'カードで払えますか？', pronunciation: 'Kādo de haraemasu ka?' },
    sv: { text: 'Kan jag betala med kort?' },
  },
  {
    en: { text: 'Good morning' },
    'pt-PT': { text: 'Bom dia' },
    es: { text: 'Buenos días' },
    fr: { text: 'Bonjour' },
    de: { text: 'Guten Morgen' },
    it: { text: 'Buongiorno' },
    ja: { text: 'おはようございます', pronunciation: 'Ohayō gozaimasu' },
    sv: { text: 'God morgon' },
  },
  {
    en: { text: 'Where is the train station?' },
    'pt-PT': { text: 'Onde fica a estação de comboios?' },
    es: { text: '¿Dónde está la estación de tren?' },
    fr: { text: 'Où est la gare ?' },
    de: { text: 'Wo ist der Bahnhof?' },
    it: { text: 'Dov’è la stazione dei treni?' },
    ja: { text: '駅はどこですか？', pronunciation: 'Eki wa doko desu ka?' },
    sv: { text: 'Var ligger tågstationen?' },
  },
];
