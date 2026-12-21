import type { IngredientNameQuery } from '@pantry-pal/db';
import { searchText } from '@pantry-pal/shared';

/**
 * Endings Russian and Ukrainian nouns and adjectives take, longest first, so
 * that `сливочным маслом` and `сливочное масло` share the stems `сливочн` and
 * `масл`. Crude by design: the stems only narrow a search that a full name,
 * then trigram similarity, also run, and a stem is never shorter than three
 * letters.
 */
const SLAVIC_ENDINGS = [
  'ями',
  'ами',
  'ого',
  'его',
  'ому',
  'ему',
  'ыми',
  'ими',
  'ой',
  'ей',
  'ий',
  'ый',
  'ая',
  'яя',
  'ое',
  'ее',
  'ые',
  'ие',
  'ых',
  'их',
  'ым',
  'им',
  'ую',
  'юю',
  'ом',
  'ем',
  'ам',
  'ям',
  'ах',
  'ях',
  'ов',
  'ев',
  'а',
  'я',
  'о',
  'е',
  'ы',
  'и',
  'у',
  'ю',
  'ь',
  'й',
  'і',
  'ї',
  'є',
];
/** Plurals in the Latin-script languages: `eggs`, `tomatoes`, `oignons`. */
const LATIN_ENDINGS = ['es', 's'];
const MIN_STEM_LENGTH = 3;

export function stem(word: string, language: string): string {
  const endings = language === 'ru' || language === 'uk' ? SLAVIC_ENDINGS : LATIN_ENDINGS;
  for (const ending of endings) {
    if (word.endsWith(ending) && word.length - ending.length >= MIN_STEM_LENGTH) {
      return word.slice(0, -ending.length);
    }
  }
  return word;
}

/**
 * A recipe's way of naming an ingredient, ready to resolve: folded as the
 * ingredient names are, without what describes an amount rather than a thing
 * (`3,2%`, `№1`), each word cut to its stem.
 */
export function ingredientNameQuery(name: string, language: string): IngredientNameQuery {
  return queryOfWords(nameWords(name), language);
}

export function nameWords(name: string): string[] {
  return searchText(name)
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((word) => word !== '' && !/\d/.test(word));
}

export function queryOfWords(words: readonly string[], language: string): IngredientNameQuery {
  const stems = words.map((word) => stem(word, language));
  return {
    folded: words.join(' '),
    stems: stems.every((value) => value.length >= MIN_STEM_LENGTH) ? stems : [],
  };
}

/**
 * The language whose word endings a name is cut by, from its letters alone:
 * Ukrainian for `і`, `ї`, `є` or `ґ`, Russian for any other Cyrillic, English
 * otherwise. Only stems and the order of equal matches depend on it, so a
 * German or French name read as English loses nothing but its plural.
 */
export function guessNameLanguage(name: string): string {
  if (/[іїєґ]/iu.test(name)) return 'uk';
  if (/\p{Script=Cyrillic}/u.test(name)) return 'ru';
  return 'en';
}
