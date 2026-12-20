/*
 * Matching what a household calls a thing against a catalog's names, for a
 * store whose provider has no search engine of its own to ask (the demo
 * store). A store that has one is asked instead: it knows its catalog better.
 *
 * Names are compared word by word, in any language the catalog has, so
 * "Whole milk", "Молоко 2,5%" and "молока" all find the milk. Russian and
 * Ukrainian change a word's ending as it is used, so two words that differ
 * only in their last two letters, or fewer, count as the same word — молоко,
 * молока — with less weight than an exact one. Both endings count: молотый
 * shares four letters with молока, but its own ending is three letters long.
 */

/** Words worth matching on: letters, or digits, never shorter than this. */
const MIN_WORD_LENGTH = 2;
/** A shared beginning at least this long is needed before an ending may differ. */
const MIN_STEM_LENGTH = 3;
/** How many letters at the end of a word an inflection may change. */
const MAX_ENDING_LENGTH = 2;

const EXACT = 1;
const PREFIX = 0.8;
const STEM = 0.6;
/** Numbers — the 2.5 of 2.5% milk — only break ties between products that match by name. */
const NUMBER_WEIGHT = 0.25;
/**
 * Words a product is only also known by count a little less than its names:
 * "хліб" finds the baguette, but "Хліб білий" first.
 */
const ALIAS_WEIGHT = 0.9;

/**
 * The words of a text, lowercased, without accents or punctuation: "Crème
 * fraîche 15 %" becomes `creme`, `fraiche`, `15`. `й` loses its breve the
 * same way on both sides, and `ё` becomes `е`, as most people type it.
 */
export function wordsOf(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= MIN_WORD_LENGTH);
}

function commonPrefixLength(a: string, b: string): number {
  const length = Math.min(a.length, b.length);
  let index = 0;
  while (index < length && a[index] === b[index]) index += 1;
  return index;
}

/** How well one word of the query matches one word of a name: 0 for not at all. */
function wordScore(query: string, word: string): number {
  if (query === word) return EXACT;

  const shorter = Math.min(query.length, word.length);
  if (shorter >= MIN_STEM_LENGTH && (word.startsWith(query) || query.startsWith(word))) {
    return PREFIX;
  }

  const shared = commonPrefixLength(query, word);
  const longer = Math.max(query.length, word.length);
  return shared >= MIN_STEM_LENGTH && shared >= longer - MAX_ENDING_LENGTH ? STEM : 0;
}

const isNumber = (word: string): boolean => /^\p{N}+$/u.test(word);

/**
 * How well a query matches a product's names, and the other words it is known
 * by, each word of the query taking its best match among all of them. 0 unless
 * some word that is not a number matched: "2.5" alone finds nothing.
 */
export function matchScore(
  queryWords: readonly string[],
  nameWords: readonly string[],
  aliasWords: readonly string[] = [],
): number {
  let byName = 0;
  let byNumber = 0;

  for (const query of queryWords) {
    if (isNumber(query)) {
      if (nameWords.includes(query)) byNumber += NUMBER_WEIGHT;
      continue;
    }
    let best = 0;
    for (const word of nameWords) best = Math.max(best, wordScore(query, word));
    for (const word of aliasWords) best = Math.max(best, ALIAS_WEIGHT * wordScore(query, word));
    byName += best;
  }

  return byName === 0 ? 0 : byName + byNumber;
}
