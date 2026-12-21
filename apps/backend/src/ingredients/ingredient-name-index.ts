import { Injectable, Logger } from '@nestjs/common';
import { IngredientsRepository, type IngredientNameEntry } from '@pantry-pal/db';

import { guessNameLanguage, nameWords, queryOfWords } from './ingredient-words';

/** How long a loaded index serves before the names are read again: an import runs from a shell. */
const RELOAD_AFTER_MS = 10 * 60 * 1000;

/** A word of a name, shorter than this, is not matched on its own unless it is a whole name. */
const MIN_SUB_PHRASE_WORD_LENGTH = 4;

interface Entry {
  readonly id: string;
  readonly locale: string;
  readonly primary: boolean;
  readonly words: readonly string[];
}

interface Index {
  /** By the whole folded name. */
  readonly byName: ReadonlyMap<string, readonly Entry[]>;
  /** By word count and the first three letters of any of its words: `2:мол`. */
  readonly byStemKey: ReadonlyMap<string, readonly Entry[]>;
  /** Direct children per ingredient: the more, the more general. */
  readonly generality: ReadonlyMap<string, number>;
  /** Every name of each ingredient, as its words. */
  readonly byId: ReadonlyMap<string, readonly (readonly string[])[]>;
}

/** How a phrase matched a name: whole, or every word by its stem. Lower ranks first. */
const HOW = { Whole: 0, Stems: 1 } as const;
type How = (typeof HOW)[keyof typeof HOW];

const stemKey = (wordCount: number, word: string): string => `${wordCount}:${word.slice(0, 3)}`;

/**
 * What a household item is, from its name alone: `Молоко Простоквашино 2,5%`
 * is milk, `Chopped tomatoes` tomato. It tags new items, and untagged ones on
 * request, so recipes can be matched against what a household has.
 *
 * Stricter than the recipe linker (`IngredientLinker`), because nobody reviews
 * the result: only a name equal to a stored one, or one whose every word starts
 * with the phrase's stems, counts — never one merely alike by trigrams. Item
 * names carry brands and descriptions, so when the whole name matches nothing,
 * its parts are tried, longest first, then from the left: `Молоко
 * Простоквашино` finds `молоко`, `Vanilla ice cream` finds `ice cream` before
 * `vanilla`.
 *
 * Held in memory — every stored name, about 25,000 — so that an import or a
 * household's backlog of items matches in milliseconds rather than a query per
 * phrase. Read again every ten minutes, since ingredients are imported from a
 * shell, never through the API.
 */
@Injectable()
export class IngredientNameIndex {
  private readonly logger = new Logger(IngredientNameIndex.name);
  private loading: Promise<Index> | null = null;
  private loadedAt = 0;

  constructor(private readonly ingredients: IngredientsRepository) {}

  /** The ingredient an item's name says it is, or `null` where nothing matches well enough. */
  async matchItemName(name: string): Promise<string | null> {
    const index = await this.index();
    return matchName(index, name);
  }

  /**
   * The ingredient a run of a recipe's words names whole or by stems, in
   * `language`: the recipe linker's fast path, before it asks the database for
   * names merely alike.
   */
  async matchRecipeWords(words: readonly string[], language: string): Promise<string | null> {
    return matchWords(await this.index(), words, language);
  }

  /**
   * Whether an item's name shares a word with any name of the ingredient, by
   * stem: `Масло Крестьянское` with `сливочное масло`. Looser than a match, for
   * ranking what to suggest, never for tagging on its own.
   */
  async sharesWord(name: string, ingredientId: string): Promise<boolean> {
    const index = await this.index();
    const language = guessNameLanguage(name);
    const stems = queryOfWords(nameWords(name), language).stems.filter(
      (stem) => stem.length >= MIN_SUB_PHRASE_WORD_LENGTH - 1,
    );
    return (index.byId.get(ingredientId) ?? []).some((words) =>
      words.some((word) => stems.some((stem) => word.startsWith(stem))),
    );
  }

  private index(): Promise<Index> {
    const stale = Date.now() - this.loadedAt > RELOAD_AFTER_MS;
    if (this.loading === null || stale) {
      this.loadedAt = Date.now();
      const previous = this.loading;
      this.loading = this.load().catch((error: unknown) => {
        // A failed reload keeps serving the last index; a first load tries again next time.
        this.logger.error(`Could not load ingredient names: ${String(error)}`);
        this.loadedAt = 0;
        return previous ?? emptyIndex();
      });
    }
    return this.loading;
  }

  private async load(): Promise<Index> {
    const [names, generality] = await Promise.all([
      this.ingredients.listNames(),
      this.ingredients.childCounts(),
    ]);
    return buildIndex(names, generality);
  }
}

function emptyIndex(): Index {
  return { byName: new Map(), byStemKey: new Map(), generality: new Map(), byId: new Map() };
}

export function buildIndex(
  names: readonly IngredientNameEntry[],
  generality: ReadonlyMap<string, number>,
): Index {
  const byName = new Map<string, Entry[]>();
  const byStemKey = new Map<string, Entry[]>();
  const byId = new Map<string, string[][]>();
  for (const row of names) {
    const words = row.searchName.split(' ').filter((word) => word !== '');
    const entry: Entry = {
      id: row.ingredientId,
      locale: row.locale,
      primary: row.isPrimary,
      words,
    };
    push(byName, row.searchName, entry);
    push(byId, row.ingredientId, words);
    for (const key of new Set(words.map((word) => stemKey(words.length, word)))) {
      push(byStemKey, key, entry);
    }
  }
  return { byName, byStemKey, generality, byId };
}

function push<K, V>(map: Map<K, V[]>, key: K, value: V): void {
  const list = map.get(key);
  if (list === undefined) map.set(key, [value]);
  else list.push(value);
}

/** Every run of a name's words, longest first, then from the left. */
function phrases(words: readonly string[]): string[][] {
  const out: string[][] = [];
  for (let length = words.length; length >= 1; length -= 1) {
    for (let start = 0; start + length <= words.length; start += 1) {
      out.push(words.slice(start, start + length));
    }
  }
  return out;
}

export function matchName(index: Index, name: string): string | null {
  const language = guessNameLanguage(name);
  const words = nameWords(name);

  for (const phrase of phrases(words)) {
    const whole = phrase.length === words.length;
    const single = phrase.length === 1 ? (phrase[0] ?? '') : null;
    if (single !== null && single.length < 3) continue;
    // A short word inside a longer name (`с`, `de`, `oil`) counts only as a whole
    // stored name: its stem alone would start too many.
    const wholeOnly = !whole && single !== null && single.length < MIN_SUB_PHRASE_WORD_LENGTH;
    const id = matchWords(index, phrase, language, wholeOnly);
    if (id !== null) return id;
  }
  return null;
}

/**
 * The ingredient one run of words names: a stored name equal to it, else one
 * of as many words each starting with one of its stems. Ties go to names in
 * `language`, then English, then the more general entry, then a primary name.
 */
export function matchWords(
  index: Index,
  words: readonly string[],
  language: string,
  wholeOnly = false,
): string | null {
  const query = queryOfWords(words, language);
  if (query.folded === '') return null;
  const candidates: Array<{ entry: Entry; how: How }> = (index.byName.get(query.folded) ?? []).map(
    (entry) => ({ entry, how: HOW.Whole }),
  );
  const [firstStem] = query.stems;
  if (!wholeOnly && firstStem !== undefined) {
    for (const entry of index.byStemKey.get(stemKey(query.stems.length, firstStem)) ?? []) {
      if (entry.words.join(' ') === query.folded) continue;
      if (query.stems.every((stem) => entry.words.some((word) => word.startsWith(stem)))) {
        candidates.push({ entry, how: HOW.Stems });
      }
    }
  }
  if (candidates.length === 0) return null;

  const rank = (locale: string): number => (locale === language ? 0 : locale === 'en' ? 1 : 2);
  candidates.sort(
    (a, b) =>
      a.how - b.how ||
      rank(a.entry.locale) - rank(b.entry.locale) ||
      (index.generality.get(b.entry.id) ?? 0) - (index.generality.get(a.entry.id) ?? 0) ||
      Number(b.entry.primary) - Number(a.entry.primary) ||
      a.entry.id.localeCompare(b.entry.id),
  );
  return candidates[0]?.entry.id ?? null;
}
