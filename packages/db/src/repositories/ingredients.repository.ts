import { searchText } from '@pantry-pal/shared';
import { and, count, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm';

import type { Database } from '../client';
import { ingredientNames, ingredientParents, ingredients } from '../schema';

/** An ingredient as a reader of one language sees it. */
export interface IngredientView {
  readonly id: string;
  /** In the reader's language, else English. */
  readonly name: string;
  /** The category its items most likely belong in, or `null`. */
  readonly category: string | null;
}

export interface IngredientMatch extends IngredientView {
  /**
   * The name the query matched, when that is not `name`: a synonym, or a name in
   * another language. A picker shows it beside the name, so "scallion" explains
   * why "green onion" came up.
   */
  readonly matchedName: string | null;
}

/** One stored name of an ingredient, folded as search reads it. */
export interface IngredientNameEntry {
  readonly ingredientId: string;
  /** The household whose own ingredient it names; `null` for the taxonomy's. */
  readonly householdId: string | null;
  readonly locale: string;
  readonly isPrimary: boolean;
  readonly searchName: string;
}

/**
 * A name to resolve to one ingredient, as `resolveName` takes it: folded by
 * `searchText`, and each of its words cut to a stem, so that an inflected
 * form (`яйца`, `сливочным маслом`) still finds `яйцо`, `сливочное масло`.
 */
export interface IngredientNameQuery {
  readonly folded: string;
  /** One per word, each at least three letters; empty to match by the whole name only. */
  readonly stems: readonly string[];
}

/**
 * The households whose own ingredients a read may see, besides the taxonomy's:
 * one household for its items and recipes, every household of a user for
 * `GET /ingredients`, none for the catalogue's recommendations.
 */
export type IngredientHouseholds = readonly string[];

/** A household's own ingredient, as `createOwn` writes it. */
export interface NewOwnIngredient {
  readonly id: string;
  readonly householdId: string;
  /** Its English primary name. */
  readonly name: string;
  readonly category: string | null;
  /** Every name, the first of each language its primary one. */
  readonly names: ReadonlyArray<{ readonly locale: string; readonly name: string }>;
  readonly parentIds: readonly string[];
}

/** Whether `column` (an ingredient's `household_id`) is the taxonomy's or one of `households`'. */
function visibleTo(column: SQL, households: IngredientHouseholds): SQL {
  if (households.length === 0) return sql`${column} is null`;
  return sql`(${column} is null or ${column} in (${sql.join(
    households.map((id) => sql`${id}::uuid`),
    sql`, `,
  )}))`;
}

/** How alike a name must be, by trigrams, to be taken without matching whole or by stems. */
const RESOLVE_MIN_SIMILARITY = 0.55;

/** `%`, `_` and the escape character itself, taken literally by `LIKE`. */
const escapeLike = (text: string): string => text.replace(/[\\%_]/g, (c) => `\\${c}`);

export class IngredientsRepository {
  constructor(private readonly db: Database) {}

  /** Whether `id` names the taxonomy's ingredient or one of `households`' own. */
  async exists(id: string, households: IngredientHouseholds): Promise<boolean> {
    const [row] = await this.db
      .select({ id: ingredients.id })
      .from(ingredients)
      .where(and(eq(ingredients.id, id), visibleTo(sql`${ingredients.householdId}`, households)))
      .limit(1);
    return row !== undefined;
  }

  /** The taxonomy's ingredients: whether it has been imported. Households' own are not counted. */
  async count(): Promise<number> {
    const [row] = await this.db
      .select({ total: count() })
      .from(ingredients)
      .where(isNull(ingredients.householdId));
    return row?.total ?? 0;
  }

  /** How many ingredients of its own a household has added. */
  async countOwn(householdId: string): Promise<number> {
    const [row] = await this.db
      .select({ total: count() })
      .from(ingredients)
      .where(eq(ingredients.householdId, householdId));
    return row?.total ?? 0;
  }

  /** The household's own ingredient whose English primary name folds to `searchName`, if any. */
  async findOwnByName(householdId: string, searchName: string): Promise<string | null> {
    const [row] = await this.db
      .select({ id: ingredients.id })
      .from(ingredients)
      .innerJoin(ingredientNames, eq(ingredientNames.ingredientId, ingredients.id))
      .where(
        and(
          eq(ingredients.householdId, householdId),
          eq(ingredientNames.locale, 'en'),
          eq(ingredientNames.isPrimary, true),
          eq(ingredientNames.searchName, searchName),
        ),
      )
      .limit(1);
    return row?.id ?? null;
  }

  /**
   * Adds a household's own ingredient with its names and parents. The caller has
   * checked that the parents are ones the household sees and the names are its
   * languages'; a name repeated in one language, folded alike, is stored once.
   */
  async createOwn(input: NewOwnIngredient): Promise<void> {
    await this.db.insert(ingredients).values({
      id: input.id,
      householdId: input.householdId,
      name: input.name,
      category: input.category,
    });
    const seen = new Set<string>();
    const primaries = new Set<string>();
    const nameRows = input.names.flatMap(({ locale, name }) => {
      const searchName = searchText(name);
      const key = `${locale} ${searchName}`;
      if (searchName === '' || seen.has(key)) return [];
      seen.add(key);
      const isPrimary = !primaries.has(locale);
      primaries.add(locale);
      return [{ ingredientId: input.id, locale, name, searchName, isPrimary }];
    });
    if (nameRows.length > 0) await this.db.insert(ingredientNames).values(nameRows);
    const parentIds = [...new Set(input.parentIds)];
    if (parentIds.length > 0) {
      await this.db
        .insert(ingredientParents)
        .values(parentIds.map((parentId) => ({ ingredientId: input.id, parentId })));
    }
  }

  /**
   * Every stored name, folded, for matching many names in memory: about 30,000
   * rows, which the backend's `IngredientNameIndex` holds and reloads now and
   * then. Households' own come with their household, for the index to keep
   * each to its own.
   */
  listNames(): Promise<IngredientNameEntry[]> {
    return this.db
      .select({
        ingredientId: ingredientNames.ingredientId,
        householdId: ingredients.householdId,
        locale: ingredientNames.locale,
        isPrimary: ingredientNames.isPrimary,
        searchName: ingredientNames.searchName,
      })
      .from(ingredientNames)
      .innerJoin(ingredients, eq(ingredients.id, ingredientNames.ingredientId));
  }

  /**
   * How many of the taxonomy's entries sit directly under each ingredient that
   * has any: the more, the more general it is, which breaks ties between equal
   * names. A household's own children are left out, so they never change how
   * another household's names match.
   */
  async childCounts(): Promise<Map<string, number>> {
    const rows = await this.db
      .select({ id: ingredientParents.parentId, children: count() })
      .from(ingredientParents)
      .innerJoin(ingredients, eq(ingredients.id, ingredientParents.ingredientId))
      .where(isNull(ingredients.householdId))
      .groupBy(ingredientParents.parentId);
    return new Map(rows.map((row) => [row.id, row.children]));
  }

  /**
   * Each of `ids` with itself and every ingredient under it in the taxonomy,
   * however deep: what an item may be tagged with to count as it (cheddar for
   * cheese), among the taxonomy's and `households`' own. An id that names no
   * ingredient is left out.
   */
  async descendantsOf(
    ids: readonly string[],
    households: IngredientHouseholds,
  ): Promise<Map<string, Set<string>>> {
    const out = new Map<string, Set<string>>();
    if (ids.length === 0) return out;
    const result = await this.db.execute<{ root: string; id: string }>(sql`
      with recursive under(root, id) as (
        select i.id, i.id from ${ingredients} i where i.id in (${sql.join(
          ids.map((id) => sql`${id}`),
          sql`, `,
        )})
        union
        select under.root, p.ingredient_id
        from ${ingredientParents} p
        join under on p.parent_id = under.id
        join ${ingredients} c on c.id = p.ingredient_id
        where ${visibleTo(sql`c.household_id`, households)}
      )
      select root, id from under`);
    for (const { root, id } of result.rows) {
      const set = out.get(root) ?? new Set<string>();
      set.add(id);
      out.set(root, set);
    }
    return out;
  }

  /**
   * Each of `ids` with every ingredient above it in the taxonomy, however far:
   * the more general kinds an item may be tagged with and still stand for it,
   * loosely ("flour" for wheat flour). An id that names no ingredient is left out.
   */
  async ancestorsOf(ids: readonly string[]): Promise<Map<string, Set<string>>> {
    const out = new Map<string, Set<string>>();
    if (ids.length === 0) return out;
    const result = await this.db.execute<{ root: string; id: string }>(sql`
      with recursive above(root, id) as (
        select i.id, i.id from ${ingredients} i where i.id in (${sql.join(
          ids.map((id) => sql`${id}`),
          sql`, `,
        )})
        union
        select above.root, p.parent_id
        from ${ingredientParents} p join above on p.ingredient_id = above.id
      )
      select root, id from above where id <> root`);
    for (const { root, id } of result.rows) {
      const set = out.get(root) ?? new Set<string>();
      set.add(id);
      out.set(root, set);
    }
    return out;
  }

  /** The primary names `ids` have in `language` itself, without falling back to English. */
  async primaryNames(ids: readonly string[], language: string): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const rows = await this.db
      .select({ id: ingredientNames.ingredientId, name: ingredientNames.name })
      .from(ingredientNames)
      .where(
        and(
          inArray(ingredientNames.ingredientId, [...ids]),
          eq(ingredientNames.locale, language),
          eq(ingredientNames.isPrimary, true),
        ),
      );
    return new Map(rows.map((row) => [row.id, row.name]));
  }

  /**
   * The named ingredients, in `language`: the taxonomy's, and `households`' own.
   * Ids that name none of those are left out, in no particular order.
   */
  async findByIds(
    ids: readonly string[],
    language: string,
    households: IngredientHouseholds,
  ): Promise<IngredientView[]> {
    if (ids.length === 0) return [];

    const result = await this.db.execute<{ id: string; name: string; category: string | null }>(sql`
      select i.id, coalesce(d.name, i.name) as name, i.category
      from ${ingredients} i
      left join ${ingredientNames} d
        on d.ingredient_id = i.id and d.locale = ${language} and d.is_primary
      where i.id in (${sql.join(
        ids.map((id) => sql`${id}`),
        sql`, `,
      )}) and ${visibleTo(sql`i.household_id`, households)}`);

    return result.rows;
  }

  /**
   * The one ingredient a recipe means by a name, or `null`: a name equal to it,
   * else one whose words start with its stems (as many words, any order), else
   * one alike by trigrams. Names in `language` win over English, which wins
   * over the rest; then the closer, then the more general — the one more
   * entries sit under, so `молоко` is milk rather than grade A milk. Among the
   * taxonomy's and `households`' own.
   */
  async resolveName(
    query: IngredientNameQuery,
    language: string,
    households: IngredientHouseholds,
  ): Promise<string | null> {
    if (query.folded === '') return null;

    const byStems =
      query.stems.length === 0
        ? sql`false`
        : sql`(array_length(string_to_array(n.search_name, ' '), 1) = ${query.stems.length} and ${sql.join(
            query.stems.map((stem) => sql`(' ' || n.search_name) like ${`% ${escapeLike(stem)}%`}`),
            sql` and `,
          )})`;

    const result = await this.db.execute<{ id: string }>(sql`
      with candidates as (
        select
          n.ingredient_id,
          n.locale,
          n.is_primary,
          case when n.search_name = ${query.folded} then 0 when ${byStems} then 1 else 2 end as how,
          similarity(n.search_name, ${query.folded}) as closeness
        from ${ingredientNames} n
        join ${ingredients} i on i.id = n.ingredient_id
        where ${visibleTo(sql`i.household_id`, households)}
          and (n.search_name = ${query.folded} or n.search_name % ${query.folded} or ${byStems})
      )
      select c.ingredient_id as id
      from candidates c
      where c.how < 2 or c.closeness >= ${RESOLVE_MIN_SIMILARITY}
      order by
        c.how,
        case c.locale when ${language} then 0 when 'en' then 1 else 2 end,
        c.closeness desc,
        (select count(*) from ${ingredientParents} p where p.parent_id = c.ingredient_id) desc,
        c.is_primary desc,
        c.ingredient_id
      limit 1`);

    return result.rows[0]?.id ?? null;
  }

  /**
   * Ingredients any of whose names, in any language stored, contain the query or
   * resemble it (trigram similarity), best first: the whole name, then its start,
   * then a later word's start, then anywhere, then only alike; within each, names
   * in `language`, then English, then the closest and shortest. Each ingredient once, by its best-matching name.
   *
   * Ingredients the reader's language names alike appear once.
   *
   * Every language is searched, not only the reader's: a household may type in
   * two, and the taxonomy's translations have gaps that English fills. The
   * taxonomy's ingredients and `households`' own.
   */
  async search(
    query: string,
    language: string,
    limit: number,
    households: IngredientHouseholds,
  ): Promise<IngredientMatch[]> {
    const folded = searchText(query);
    if (folded === '') return [];
    const contains = `%${escapeLike(folded)}%`;
    const startsWith = `${escapeLike(folded)}%`;
    const wordStartsWith = `% ${escapeLike(folded)}%`;

    const result = await this.db.execute<{
      id: string;
      name: string;
      category: string | null;
      matched_name: string;
    }>(sql`
      with matches as (
        select
          n.ingredient_id,
          n.name,
          case
            when n.search_name = ${folded} then 0
            when n.search_name like ${startsWith} then 1
            when n.search_name like ${wordStartsWith} then 2
            when n.search_name like ${contains} then 3
            else 4
          end as match_rank,
          case n.locale when ${language} then 0 when 'en' then 1 else 2 end as language_rank,
          n.is_primary,
          similarity(n.search_name, ${folded}) as closeness
        from ${ingredientNames} n
        join ${ingredients} v on v.id = n.ingredient_id
        where ${visibleTo(sql`v.household_id`, households)}
          and (n.search_name like ${contains} or n.search_name % ${folded})
      ),
      best as (
        select distinct on (ingredient_id) *
        from matches
        order by ingredient_id, match_rank, language_rank, is_primary desc, closeness desc
      )
      select b.ingredient_id as id, coalesce(d.name, i.name) as name, i.category,
        b.name as matched_name
      from best b
      join ${ingredients} i on i.id = b.ingredient_id
      left join ${ingredientNames} d
        on d.ingredient_id = b.ingredient_id and d.locale = ${language} and d.is_primary
      order by b.match_rank, b.language_rank, b.closeness desc, length(coalesce(d.name, i.name)), b.ingredient_id
      limit ${limit * 2}`);

    // The taxonomy has near twins (whiskey and whisky, veal and veal meat), which
    // a language may name alike: one of each name, the better ranked.
    const seen = new Set<string>();
    return result.rows
      .filter(({ name }) => {
        const key = searchText(name);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, limit)
      .map(({ id, name, category, matched_name }) => ({
        id,
        name,
        category,
        matchedName: searchText(matched_name) === searchText(name) ? null : matched_name,
      }));
  }
}
