import {
  BadRequestException,
  ConflictException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  findPostgresError,
  PG_ERROR,
  RecipesRepository,
  Transactional,
  type HouseholdRecipeRow,
  type HouseholdRecipeSummaryRow,
  type RecipeRow,
  type RecipeTranslationSummaryRow,
} from '@pantry-pal/db';
import {
  localeLookupOrder,
  MAX_RECIPE_TITLE_LENGTH,
  MAX_RECIPES_PER_HOUSEHOLD,
  RECIPE_DOCUMENT_VERSION,
  RECIPE_IMPORT_ERROR,
  type AdminRecipe,
  type Recipe,
  type RecipeDocument,
  type RecipeCatalogueSummary,
  type RecipeIngredient,
  type RecipeRelinkSummary,
  type RecipeSummary,
} from '@pantry-pal/shared';
import type { AdminRecipeDto, CreateOwnRecipeDto, ImportRecipeDto } from '@pantry-pal/shared/dto';

import type { Membership } from '../common/request-context';
import { ChangeFeed } from '../realtime/change-feed';
import { CooklangTitleMissingError, parseCooklang } from './cooklang';
import { IngredientLinker } from './ingredient-linker';
import { checkRecipeUrl, fetchRecipePage, RecipeImportError } from './page-fetcher';
import { findPageRecipe, languageTag } from './page-recipe';
import { pageRecipeToCooklang } from './page-to-cooklang';

/** A text in one language: what a reader is served. */
interface Text {
  locale: string;
  title: string;
  document: RecipeDocument;
}

/**
 * Recipes: the household's own, imported from web pages, and the
 * recommendations every household sees, written through the admin API.
 *
 * Each is Cooklang text, stored as written with the JSON parsed from it; a
 * translation is another text of the same recipe. Readers get the text for
 * their exact tag, else for its language, else the original.
 *
 * Every text's ingredients are matched to the ingredients table when it is
 * written (`IngredientLinker`), so reads only compare them with what the
 * household has in stock.
 *
 * A household's changes are announced as `recipes.changed`, without the
 * recipes: members may read different languages, and a broadcast reaches the
 * whole household's room in one.
 */
@Injectable()
export class RecipesService {
  constructor(
    private readonly recipes: RecipesRepository,
    private readonly changes: ChangeFeed,
    private readonly linker: IngredientLinker,
  ) {}

  /** The household's own recipes and every recommendation, newest first. */
  async list(membership: Membership, locale: string): Promise<RecipeSummary[]> {
    const [rows, stock] = await Promise.all([
      this.recipes.listForHousehold(membership.householdId),
      this.recipes.availability(membership.householdId),
    ]);
    const texts = await this.translatedTexts(
      rows.map((row) => row.id),
      locale,
    );
    return rows.map((row) => toSummary(row, texts.get(row.id) ?? originalText(row), stock));
  }

  async get(membership: Membership, id: string, locale: string): Promise<Recipe> {
    const row = await this.recipes.findForHousehold(membership.householdId, id);
    if (row === undefined) throw new NotFoundException('Recipe not found');

    const order = localeLookupOrder(locale);
    const [translations, stock] = await Promise.all([
      this.recipes.findTranslations(id, order),
      this.recipes.availability(membership.householdId),
    ]);
    const translation = order
      .map((tag) => translations.find((entry) => entry.locale === tag))
      .find((entry) => entry !== undefined);

    return translation === undefined
      ? toRecipe(row, originalText(row), row.source, stock)
      : toRecipe(row, translation, translation.source, stock);
  }

  /**
   * Fetches a page, finds the recipe its site marked up, and keeps it as the
   * household's own, in Cooklang. A page imported before answers with that copy.
   *
   * No transaction: the fetch takes seconds, and the write is one row. A
   * concurrent import of the same page loses at the unique index and answers
   * with the winner's copy.
   */
  async import(
    membership: Membership,
    userId: string,
    locale: string,
    dto: ImportRecipeDto,
  ): Promise<Recipe> {
    const url = checkRecipeUrl(dto.url).href;

    const existing = await this.recipes.findBySourceUrl(membership.householdId, url);
    if (existing !== undefined) return this.get(membership, existing.id, locale);

    if (
      (await this.recipes.countForHousehold(membership.householdId)) >= MAX_RECIPES_PER_HOUSEHOLD
    ) {
      throw new RecipeImportError(
        RECIPE_IMPORT_ERROR.TooMany,
        `A household keeps at most ${MAX_RECIPES_PER_HOUSEHOLD} recipes`,
      );
    }

    const page = await fetchRecipePage(url);
    const found = findPageRecipe(page.html);
    if (found === null) {
      throw new RecipeImportError(
        RECIPE_IMPORT_ERROR.NoRecipe,
        'No recipe is marked up on that page',
      );
    }

    const recipeLocale = found.language ?? languageTag(locale.split('-')[0] ?? locale) ?? 'en';
    const recipe = { ...found, title: found.title.slice(0, MAX_RECIPE_TITLE_LENGTH) };
    const source = pageRecipeToCooklang(recipe, url, recipeLocale);
    const document = await this.linker.link(
      parseCooklang(source),
      recipeLocale,
      membership.householdId,
    );

    let created: RecipeRow;
    try {
      created = await this.recipes.create({
        householdId: membership.householdId,
        locale: recipeLocale,
        title: document.title.slice(0, MAX_RECIPE_TITLE_LENGTH),
        source,
        document,
        sourceUrl: url,
        imageUrl: recipe.imageUrl,
        createdBy: userId,
      });
    } catch (error) {
      if (findPostgresError(error)?.code !== PG_ERROR.UniqueViolation) throw error;
      const winner = await this.recipes.findBySourceUrl(membership.householdId, url);
      if (winner === undefined) throw error;
      return this.get(membership, winner.id, locale);
    }

    this.changes.publish({ type: 'recipes.changed', householdId: membership.householdId });
    return this.get(membership, created.id, locale);
  }

  /**
   * Keeps a recipe written as Cooklang text — by an assistant over MCP — as the
   * household's own: parsed, its ingredients matched in `dto.language` against
   * the taxonomy's and the household's own, and announced. A text without a
   * `title` is a 400.
   */
  async createOwn(
    membership: Membership,
    userId: string,
    locale: string,
    dto: CreateOwnRecipeDto,
  ): Promise<Recipe> {
    if (
      (await this.recipes.countForHousehold(membership.householdId)) >= MAX_RECIPES_PER_HOUSEHOLD
    ) {
      throw new ConflictException(`A household keeps at most ${MAX_RECIPES_PER_HOUSEHOLD} recipes`);
    }

    let parsed: RecipeDocument;
    try {
      parsed = parseCooklang(dto.source);
    } catch (error) {
      if (error instanceof CooklangTitleMissingError) throw new BadRequestException(error.message);
      throw error;
    }
    const document = await this.linker.link(parsed, dto.language, membership.householdId);

    const created = await this.recipes.create({
      householdId: membership.householdId,
      locale: dto.language,
      title: document.title.slice(0, MAX_RECIPE_TITLE_LENGTH),
      source: dto.source,
      document,
      sourceUrl: null,
      imageUrl: null,
      createdBy: userId,
    });
    this.changes.publish({ type: 'recipes.changed', householdId: membership.householdId });
    return this.get(membership, created.id, locale);
  }

  /** The household's own recipe. A recommendation is let go of with `unfavourite` instead. */
  async remove(membership: Membership, id: string): Promise<void> {
    const row = await this.recipes.findForHousehold(membership.householdId, id);
    if (row === undefined) throw new NotFoundException('Recipe not found');
    if (row.householdId === null) {
      throw new ConflictException('A recommendation is not deleted: take it out of favourites');
    }
    await this.recipes.deleteOwn(membership.householdId, id);
    this.changes.publish({ type: 'recipes.changed', householdId: membership.householdId });
  }

  /** Saves a recommendation to the household's favourites, or takes it out. */
  async setFavourite(membership: Membership, id: string, favourite: boolean): Promise<void> {
    const row = await this.recipes.findForHousehold(membership.householdId, id);
    if (row === undefined) throw new NotFoundException('Recipe not found');
    if (row.householdId !== null) {
      throw new ConflictException("The household's own recipes are always among its favourites");
    }

    const changed = favourite
      ? await this.recipes.addFavourite(membership.householdId, id)
      : await this.recipes.removeFavourite(membership.householdId, id);
    if (changed)
      this.changes.publish({ type: 'recipes.changed', householdId: membership.householdId });
  }

  // ── Recommendations, through the admin API ─────────────────────────────────

  async listRecommendations(): Promise<AdminRecipe[]> {
    const [rows, translations] = await Promise.all([
      this.recipes.listRecommendations(),
      this.recipes.listRecommendationTranslations(),
    ]);
    return rows.map((row) =>
      toAdminRecipe(
        row,
        translations.filter((translation) => translation.recipeId === row.id),
      ),
    );
  }

  async getRecommendation(id: string): Promise<AdminRecipe> {
    const row = await this.recipes.findRecommendation(id);
    if (row === undefined) throw new NotFoundException('Recommendation not found');
    return toAdminRecipe(row, await this.recipes.findTranslations(id));
  }

  @Transactional()
  async createRecommendation(dto: AdminRecipeDto): Promise<AdminRecipe> {
    const { original, translations } = await this.linkTexts(dto.locale, parseAdminRecipe(dto));
    const row = await this.recipes.create({
      householdId: null,
      locale: dto.locale,
      title: original.title.slice(0, MAX_RECIPE_TITLE_LENGTH),
      source: dto.source,
      document: original,
      sourceUrl: dto.sourceUrl ?? null,
      imageUrl: dto.imageUrl ?? null,
      createdBy: null,
    });
    await this.recipes.replaceTranslations(row.id, translations);
    return this.getRecommendation(row.id);
  }

  /** Replaces the recommendation whole: its text, links and every translation. */
  @Transactional()
  async replaceRecommendation(id: string, dto: AdminRecipeDto): Promise<AdminRecipe> {
    const { original, translations } = await this.linkTexts(dto.locale, parseAdminRecipe(dto));
    const row = await this.recipes.updateRecommendation(id, {
      locale: dto.locale,
      title: original.title.slice(0, MAX_RECIPE_TITLE_LENGTH),
      source: dto.source,
      document: original,
      sourceUrl: dto.sourceUrl ?? null,
      imageUrl: dto.imageUrl ?? null,
    });
    if (row === undefined) throw new NotFoundException('Recommendation not found');
    await this.recipes.replaceTranslations(id, translations);
    return this.getRecommendation(id);
  }

  /**
   * Writes the starter catalogue's recipes as recommendations, by slug: new
   * ones created, those whose texts changed — or were parsed by an older
   * document version — written anew, the rest left alone.
   */
  async syncCatalogue(
    entries: ReadonlyArray<{ slug: string; source: string; translations: Record<string, string> }>,
  ): Promise<RecipeCatalogueSummary> {
    const stored = new Map(
      (await this.recipes.listCatalogue()).map((row) => [row.slug ?? '', row]),
    );
    const summary: RecipeCatalogueSummary = { created: 0, updated: 0, unchanged: 0 };

    for (const entry of entries) {
      const dto: AdminRecipeDto = {
        locale: CATALOGUE_LOCALE,
        source: entry.source,
        translations: entry.translations,
      };
      const row = stored.get(entry.slug);
      if (row === undefined) {
        // One recipe at a time: each is its own transaction, and links in parallel inside.
        // oxlint-disable-next-line no-await-in-loop
        await this.writeCatalogueRecipe(null, entry.slug, dto);
        summary.created += 1;
      } else if (
        row.version !== RECIPE_DOCUMENT_VERSION ||
        row.source !== entry.source ||
        !sameTexts(row.translations, entry.translations)
      ) {
        // oxlint-disable-next-line no-await-in-loop
        await this.writeCatalogueRecipe(row.id, entry.slug, dto);
        summary.updated += 1;
      } else {
        summary.unchanged += 1;
      }
    }
    return summary;
  }

  @Transactional()
  private async writeCatalogueRecipe(
    id: string | null,
    slug: string,
    dto: AdminRecipeDto,
  ): Promise<void> {
    const { original, translations } = await this.linkTexts(dto.locale, parseAdminRecipe(dto));
    const fields = {
      locale: dto.locale,
      title: original.title.slice(0, MAX_RECIPE_TITLE_LENGTH),
      source: dto.source,
      document: original,
      slug,
    };
    const recipeId =
      id === null
        ? (
            await this.recipes.create({
              ...fields,
              householdId: null,
              sourceUrl: null,
              imageUrl: null,
              createdBy: null,
            })
          ).id
        : id;
    if (id !== null) await this.recipes.updateRecommendation(id, fields);
    await this.recipes.replaceTranslations(recipeId, translations);
  }

  async deleteRecommendation(id: string): Promise<void> {
    if (!(await this.recipes.deleteRecommendation(id))) {
      throw new NotFoundException('Recommendation not found');
    }
  }

  /**
   * Parses every stored text again and matches its ingredients anew: after the
   * ingredients were imported or re-imported, or a new document version. One
   * text at a time, so a large catalogue does not hold the pool; texts that no
   * longer parse are left as they are. `updated_at` is not moved: nothing a
   * person wrote changed.
   *
   * With `householdId`, only that household's own recipes: after it added an
   * ingredient of its own, which they may name. Announced as `recipes.changed`
   * then, since the household's counts may have moved.
   */
  async relinkAll(householdId?: string): Promise<RecipeRelinkSummary> {
    const originals = await this.recipes.listAllSources(householdId);
    const translations = await this.recipes.listAllTranslationSources(householdId);
    const summary: RecipeRelinkSummary = { texts: 0, ingredients: 0, linked: 0 };

    const relink = async (
      locale: string,
      source: string,
      owner: string | null,
    ): Promise<RecipeDocument | null> => {
      let document: RecipeDocument;
      try {
        document = await this.linker.link(parseCooklang(source), locale, owner);
      } catch (error) {
        if (error instanceof CooklangTitleMissingError) return null;
        throw error;
      }
      const listed = document.ingredients.filter((ingredient) => ingredient.listed);
      summary.texts += 1;
      summary.ingredients += listed.length;
      summary.linked += listed.filter((ingredient) => ingredient.ingredientId != null).length;
      return document;
    };

    for (const row of originals) {
      // One text at a time, by design: see above.
      // oxlint-disable-next-line no-await-in-loop
      const document = await relink(row.locale, row.source, row.householdId);
      // oxlint-disable-next-line no-await-in-loop
      if (document !== null) await this.recipes.setDocument(row.id, titleOf(document), document);
    }
    for (const row of translations) {
      // oxlint-disable-next-line no-await-in-loop
      const document = await relink(row.locale, row.source, row.householdId);
      if (document !== null) {
        // oxlint-disable-next-line no-await-in-loop
        await this.recipes.setTranslationDocument(
          row.recipeId,
          row.locale,
          titleOf(document),
          document,
        );
      }
    }
    if (householdId !== undefined && summary.texts > 0) {
      this.changes.publish({ type: 'recipes.changed', householdId });
    }
    return summary;
  }

  /** The original and each translation with their ingredients matched, each in its own language. */
  private async linkTexts(
    locale: string,
    texts: ReturnType<typeof parseAdminRecipe>,
  ): Promise<ReturnType<typeof parseAdminRecipe>> {
    const [original, ...translations] = await Promise.all([
      // Recommendations: the taxonomy's ingredients only, which every household sees.
      this.linker.link(texts.original, locale, null),
      ...texts.translations.map((entry) => this.linker.link(entry.document, entry.locale, null)),
    ]);
    return {
      original: original ?? texts.original,
      translations: texts.translations.map((entry, index) => ({
        ...entry,
        document: translations[index] ?? entry.document,
      })),
    };
  }

  /** Each recipe's text for `locale` where a translation has one: the exact tag, else its language. */
  private async translatedTexts(
    recipeIds: readonly string[],
    locale: string,
  ): Promise<Map<string, Text>> {
    const order = localeLookupOrder(locale);
    const rows = await this.recipes.listTranslations(recipeIds, order);
    const rank = (row: RecipeTranslationSummaryRow): number => order.indexOf(row.locale);

    const best = new Map<string, Text>();
    for (const row of rows.toSorted((a, b) => rank(b) - rank(a))) {
      best.set(row.recipeId, { locale: row.locale, title: row.title, document: row.document });
    }
    return best;
  }
}

/** The title missing from a text is the admin's mistake: a 400 naming which text. */
function parseAdminRecipe(dto: AdminRecipeDto): {
  original: RecipeDocument;
  translations: Array<{ locale: string; title: string; source: string; document: RecipeDocument }>;
} {
  const entries = Object.entries(dto.translations ?? {});
  if (entries.some(([locale]) => locale === dto.locale)) {
    throw new BadRequestException(
      `translations must not repeat the original's locale, ${dto.locale}`,
    );
  }

  return {
    original: parseAdminText(dto.locale, dto.source),
    translations: entries.map(([locale, source]) => {
      const document = parseAdminText(locale, source);
      return { locale, title: document.title.slice(0, MAX_RECIPE_TITLE_LENGTH), source, document };
    }),
  };
}

function parseAdminText(locale: string, source: string): RecipeDocument {
  try {
    return parseCooklang(source);
  } catch (error) {
    if (error instanceof CooklangTitleMissingError) {
      throw new BadRequestException({
        statusCode: HttpStatus.BAD_REQUEST,
        error: 'Bad Request',
        message: `The ${locale} text has no title: add \`title:\` to its metadata`,
      });
    }
    throw error;
  }
}

/** The language the starter catalogue's recipes are written in first. */
const CATALOGUE_LOCALE = 'en';

function sameTexts(stored: ReadonlyMap<string, string>, files: Record<string, string>): boolean {
  const entries = Object.entries(files);
  return (
    entries.length === stored.size &&
    entries.every(([locale, source]) => stored.get(locale) === source)
  );
}

function titleOf(document: RecipeDocument): string {
  return document.title.slice(0, MAX_RECIPE_TITLE_LENGTH);
}

/** What a household has, as a recipe asks for it: on its shelves, always, and in a more general kind. */
interface Availability {
  stocked: ReadonlySet<string>;
  staples: ReadonlySet<string>;
  general: ReadonlySet<string>;
}

/**
 * Whether the household has an ingredient: matched, and among what it stocks
 * or always has, or above one of those in the taxonomy.
 */
function isInStock(ingredient: RecipeIngredient, stock: Availability): boolean {
  const id = ingredient.ingredientId;
  return id != null && (stock.stocked.has(id) || stock.staples.has(id) || stock.general.has(id));
}

/** At home only as something more general: "flour" for the wheat flour asked for. */
function isSimilar(ingredient: RecipeIngredient, stock: Availability): boolean {
  const id = ingredient.ingredientId;
  return id != null && stock.general.has(id) && !stock.stocked.has(id) && !stock.staples.has(id);
}

function isStaple(ingredient: RecipeIngredient, stock: Availability): boolean {
  return ingredient.ingredientId != null && stock.staples.has(ingredient.ingredientId);
}

function originalText(row: HouseholdRecipeSummaryRow): Text {
  return { locale: row.locale, title: row.title, document: row.document };
}

function toSummary(row: HouseholdRecipeSummaryRow, text: Text, stock: Availability): RecipeSummary {
  const listed = text.document.ingredients.filter((ingredient) => ingredient.listed);
  return {
    id: row.id,
    householdId: row.householdId,
    title: text.title,
    locale: text.locale,
    originalLocale: row.locale,
    imageUrl: row.imageUrl,
    sourceUrl: row.sourceUrl,
    servings: text.document.servings,
    time: text.document.time,
    ingredientCount: listed.length,
    inStockCount: listed.filter((ingredient) => isInStock(ingredient, stock)).length,
    favourite: row.favourite,
    createdAt: row.createdAt.toISOString(),
  };
}

function toRecipe(
  row: HouseholdRecipeRow,
  text: Text,
  source: string,
  stock: Availability,
): Recipe {
  return {
    ...toSummary(row, text, stock),
    document: text.document,
    inStock: text.document.ingredients.map((ingredient) => isInStock(ingredient, stock)),
    staple: text.document.ingredients.map((ingredient) => isStaple(ingredient, stock)),
    similar: text.document.ingredients.map((ingredient) => isSimilar(ingredient, stock)),
    source,
  };
}

function toAdminRecipe(
  row: RecipeRow,
  translations: ReadonlyArray<{ locale: string; source: string }>,
): AdminRecipe {
  return {
    id: row.id,
    locale: row.locale,
    source: row.source,
    sourceUrl: row.sourceUrl,
    imageUrl: row.imageUrl,
    title: row.title,
    translations: Object.fromEntries(translations.map((entry) => [entry.locale, entry.source])),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
