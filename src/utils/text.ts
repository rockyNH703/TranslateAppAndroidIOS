/** Lower-case, trimmed, without surrounding punctuation and with single spaces: for matching, never for display. */
export function normalizeForMatch(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/^[\s¿¡"'.,!?。？！、]+|[\s"'.,!?。？！、]+$/g, '')
    .replace(/\s+/g, ' ');
}

const CJK = /[぀-ヿ㐀-䶿一-鿿가-힯]/g;

/** Word count for stats. Scripts written without spaces count one word per character. */
export function countWords(value: string): number {
  const cjk = value.match(CJK)?.length ?? 0;
  const rest = value.replace(CJK, ' ').trim();
  const spaced = rest ? rest.split(/\s+/).filter((word) => /[^\s.,!?;:"'()¿¡…«»“”„–—-]/.test(word)).length : 0;
  return cjk + spaced;
}

export function truncate(value: string, max: number): string {
  return value.length <= max ? value : `${value.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}
