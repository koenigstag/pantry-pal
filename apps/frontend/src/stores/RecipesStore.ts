import {
  COOK_ERROR,
  MAX_RECIPES_PER_HOUSEHOLD,
  PANTRY_EVENT,
  RECIPE_IMPORT_ERROR,
  type CookPreview,
  type CookResult,
  type CookUndoResult,
  type IngredientItemSuggestion,
  type ItemIngredientsResult,
  type Recipe,
  type RecipeShoppingResult,
  type RecipeSummary,
  type RecipesChangedPayload,
} from '@pantry-pal/shared';
import type { CookLineDto } from '@pantry-pal/shared/dto';
import { makeAutoObservable, observableRef, runInAction } from 'mobx';

import { messages } from '../i18n/messages';
import { ApiError, type PantryApi } from '../services/api';
import type { PantrySocket } from '../services/socket';
import type { PantryStore } from './PantryStore';

type LoadState = 'idle' | 'loading' | 'ready' | 'error';

export type RecipeResult<T> = { ok: true; value: T } | { ok: false; error: string };

/** How long after the last change to an item the recipes are fetched again. */
const STOCK_SETTLE_MS = 800;

/** What "Cooked" answered: done, or refused because the preview went out of date. */
export type CookOutcome =
  | { ok: true; value: CookResult }
  | { ok: false; error: string; stale: boolean; applied: boolean };

/**
 * The household's recipes: its own, imported from recipe sites, and the
 * recommendations every household sees, in this user's language where the
 * server has a translation.
 *
 * Online only, like the editors: recipes are not in the offline mirror. The
 * service worker's read cache still shows the last list fetched. Another
 * member's change arrives as `RecipesChanged`, which names no recipe — each
 * member reads their own language — so a list on screen is fetched again.
 */
export class RecipesStore {
  private readonly api: PantryApi;
  private readonly socket: PantrySocket;
  private readonly pantry: PantryStore;

  recipes: readonly RecipeSummary[] = [];
  loadState: LoadState = 'idle';
  /**
   * Moves whenever what the household has may have changed — an item, a
   * staple, a recipe — so a recipe on screen fetches its "at home" marks again.
   */
  revision = 0;
  /** Which household `recipes` belongs to: a household switch must not show the last one's. */
  private loadedFor: string | null = null;
  private settleTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(api: PantryApi, socket: PantrySocket, pantry: PantryStore) {
    this.api = api;
    this.socket = socket;
    this.pantry = pantry;

    makeAutoObservable<RecipesStore, 'api' | 'socket' | 'pantry' | 'loadedFor' | 'settleTimer'>(
      this,
      {
        api: false,
        socket: false,
        pantry: false,
        loadedFor: false,
        settleTimer: false,
        recipes: observableRef,
      },
      { autoBind: true },
    );
  }

  /**
   * Listens to the session's socket, as `PantryStore.connect` does, and with it:
   * a development remount disposes the stores and connects them again.
   */
  connect(): void {
    this.socket.on(PANTRY_EVENT.RecipesChanged, this.handleChanged);
    // The server's own word that an item changed: by then the counts it serves include it.
    this.socket.on(PANTRY_EVENT.ItemCreated, this.handleStockChanged);
    this.socket.on(PANTRY_EVENT.ItemUpdated, this.handleStockChanged);
    this.socket.on(PANTRY_EVENT.ItemDeleted, this.handleStockChanged);
  }

  dispose(): void {
    this.socket.off(PANTRY_EVENT.RecipesChanged, this.handleChanged);
    this.socket.off(PANTRY_EVENT.ItemCreated, this.handleStockChanged);
    this.socket.off(PANTRY_EVENT.ItemUpdated, this.handleStockChanged);
    this.socket.off(PANTRY_EVENT.ItemDeleted, this.handleStockChanged);
    if (this.settleTimer !== null) clearTimeout(this.settleTimer);
  }

  /**
   * Food and drink on the shelves that say nothing of what they are: recipes
   * cannot count them until they name an ingredient.
   */
  get untaggedFood(): number {
    return this.pantry.items.filter(
      (item) => item.isEdible && item.ingredientId === null && item.quantity > 0,
    ).length;
  }

  /** The household's own recipes and the recommendations it saved, newest first. */
  get favourites(): readonly RecipeSummary[] {
    return this.recipes.filter((recipe) => recipe.favourite);
  }

  get recommendations(): readonly RecipeSummary[] {
    return this.recipes.filter((recipe) => recipe.householdId === null);
  }

  /**
   * Every recipe the household has at least one ingredient for: the fewest
   * missing first, then the larger share at home, then newest. What is at home
   * is the server's count, as of the last fetch.
   */
  get cookable(): readonly RecipeSummary[] {
    return this.recipes
      .filter((recipe) => recipe.inStockCount > 0)
      .toSorted(
        (a, b) =>
          missing(a) - missing(b) ||
          b.inStockCount / b.ingredientCount - a.inStockCount / a.ingredientCount,
      );
  }

  /** Fetches the list, keeping the one on screen while it does. */
  async load(): Promise<void> {
    const householdId = this.pantry.householdId;
    if (householdId === null) return;

    if (this.loadedFor !== householdId) {
      this.recipes = [];
      this.loadState = 'loading';
    }
    try {
      const recipes = await this.api.listRecipes(householdId);
      runInAction(() => {
        if (this.pantry.householdId !== householdId) return;
        this.recipes = recipes;
        this.loadedFor = householdId;
        this.loadState = 'ready';
      });
    } catch {
      runInAction(() => {
        // A list already shown stays: a failed refresh is not worth losing it over.
        if (this.loadedFor !== householdId) this.loadState = 'error';
      });
    }
  }

  async get(recipeId: string): Promise<RecipeResult<Recipe>> {
    const householdId = this.pantry.householdId;
    if (householdId === null) return { ok: false, error: messages.recipes.loadFailed };
    try {
      return { ok: true, value: await this.api.getRecipe(householdId, recipeId) };
    } catch (error) {
      const notFound = error instanceof ApiError && (error.status === 404 || error.status === 400);
      return {
        ok: false,
        error: notFound ? messages.recipes.notFound : messages.recipes.loadFailed,
      };
    }
  }

  /** Keeps the recipe a page marks up, then shows the list with it. */
  async importFromUrl(url: string): Promise<RecipeResult<Recipe>> {
    const householdId = this.pantry.householdId;
    if (householdId === null) return { ok: false, error: messages.recipes.loadFailed };
    try {
      const recipe = await this.api.importRecipe(householdId, { url });
      void this.load();
      return { ok: true, value: recipe };
    } catch (error) {
      return { ok: false, error: importError(error) };
    }
  }

  /** The household's own recipe. */
  async remove(recipeId: string): Promise<string | null> {
    const householdId = this.pantry.householdId;
    if (householdId === null) return messages.recipes.changeFailed;
    try {
      await this.api.removeRecipe(householdId, recipeId);
      runInAction(() => {
        this.recipes = this.recipes.filter((recipe) => recipe.id !== recipeId);
      });
      return null;
    } catch {
      return messages.recipes.changeFailed;
    }
  }

  /** Saves a recommendation to the favourites, or takes it out. Shown at once, put back on failure. */
  async setFavourite(recipeId: string, favourite: boolean): Promise<string | null> {
    const householdId = this.pantry.householdId;
    if (householdId === null) return messages.recipes.changeFailed;

    const mark = (value: boolean): void => {
      this.recipes = this.recipes.map((recipe) =>
        recipe.id === recipeId ? { ...recipe, favourite: value } : recipe,
      );
    };
    mark(favourite);
    try {
      await this.api.setRecipeFavourite(householdId, recipeId, favourite);
      return null;
    } catch {
      runInAction(() => mark(!favourite));
      return messages.recipes.changeFailed;
    }
  }

  // ── Cooking ─────────────────────────────────────────────────────────────

  /** Tags the household's untagged food and drink by their names. */
  async tagItems(): Promise<RecipeResult<ItemIngredientsResult>> {
    const result = await this.call((householdId) => this.api.tagItemIngredients(householdId));
    if (result.ok && result.value.tagged > 0) this.stockChanged();
    return result;
  }

  /** Makes an ingredient one the household always has, or no longer. */
  async setStaple(ingredientId: string, staple: boolean): Promise<string | null> {
    const result = await this.call((householdId) =>
      this.api.setStaple(householdId, ingredientId, staple),
    );
    if (result.ok) this.stockChanged();
    return result.ok ? null : result.error;
  }

  async candidates(ingredientId: string): Promise<RecipeResult<IngredientItemSuggestion[]>> {
    return this.call((householdId) => this.api.ingredientCandidates(householdId, ingredientId));
  }

  /** The category an ingredient's items most likely belong in, or `null`. */
  async ingredientCategory(ingredientId: string, language: string): Promise<string | null> {
    try {
      const [ingredient] = await this.api.lookupIngredients([ingredientId], language);
      return ingredient?.category ?? null;
    } catch {
      return null;
    }
  }

  /** Puts missing ingredients on the first shopping list in use. */
  async buy(
    items: ReadonlyArray<{ ingredientId: string; name: string }>,
  ): Promise<RecipeResult<RecipeShoppingResult>> {
    return this.call((householdId) => this.api.buyIngredients(householdId, { items: [...items] }));
  }

  async previewCook(recipeId: string, servings?: number): Promise<RecipeResult<CookPreview>> {
    return this.call((householdId) =>
      this.api.previewCook(householdId, recipeId, servings === undefined ? {} : { servings }),
    );
  }

  /** Takes `lines` off the shelves under `key`, which the caller keeps until it succeeds. */
  async cook(recipeId: string, key: string, lines: CookLineDto[]): Promise<CookOutcome> {
    const householdId = this.pantry.householdId;
    if (householdId === null) {
      return { ok: false, error: messages.recipes.changeFailed, stale: false, applied: false };
    }
    try {
      const value = await this.api.cookRecipe(householdId, recipeId, { key, lines });
      this.stockChanged();
      return { ok: true, value };
    } catch (error) {
      const code = error instanceof ApiError ? error.code : undefined;
      return {
        ok: false,
        error:
          code === COOK_ERROR.Stale
            ? messages.recipes.cook.stale
            : error instanceof ApiError
              ? messages.recipes.changeFailed
              : messages.errors.unreachable,
        stale: code === COOK_ERROR.Stale,
        applied: code === COOK_ERROR.AlreadyApplied,
      };
    }
  }

  async undoCook(cookId: string): Promise<RecipeResult<CookUndoResult>> {
    const result = await this.call((householdId) => this.api.undoCook(householdId, cookId));
    if (result.ok) this.stockChanged();
    return result;
  }

  /** A call for the household on screen, its failure in the catalog's words. */
  private async call<T>(run: (householdId: string) => Promise<T>): Promise<RecipeResult<T>> {
    const householdId = this.pantry.householdId;
    if (householdId === null) return { ok: false, error: messages.recipes.changeFailed };
    try {
      return { ok: true, value: await run(householdId) };
    } catch (error) {
      return {
        ok: false,
        error:
          error instanceof ApiError ? messages.recipes.changeFailed : messages.errors.unreachable,
      };
    }
  }

  /** What the household has changed: the list and any recipe on screen fetch their marks again. */
  private stockChanged(): void {
    this.revision += 1;
    if (this.loadedFor !== null) void this.load();
  }

  private handleStockChanged(payload: {
    householdId?: string;
    item?: { householdId: string };
  }): void {
    const householdId = payload.householdId ?? payload.item?.householdId;
    if (householdId !== undefined && householdId !== this.pantry.householdId) return;
    // Several items change at once (a cook, an import): fetch once they settle.
    if (this.settleTimer !== null) clearTimeout(this.settleTimer);
    this.settleTimer = setTimeout(() => {
      this.settleTimer = null;
      this.stockChanged();
    }, STOCK_SETTLE_MS);
  }

  private handleChanged(payload: RecipesChangedPayload): void {
    if (payload.householdId !== this.pantry.householdId) return;
    this.revision += 1;
    if (payload.householdId === this.loadedFor) void this.load();
  }
}

/** How many of a recipe's ingredients the household lacks, or cannot be told it has. */
const missing = (recipe: RecipeSummary): number => recipe.ingredientCount - recipe.inStockCount;

/** The catalog's words for a refusal's `code`. */
function importError(error: unknown): string {
  const t = messages.recipes.import.errors;
  if (!(error instanceof ApiError)) return messages.errors.unreachable;
  switch (error.code) {
    case RECIPE_IMPORT_ERROR.BlockedUrl:
      return t.blockedUrl;
    case RECIPE_IMPORT_ERROR.Unreachable:
      return t.unreachable;
    case RECIPE_IMPORT_ERROR.NotAPage:
      return t.notAPage;
    case RECIPE_IMPORT_ERROR.NoRecipe:
      return t.noRecipe;
    case RECIPE_IMPORT_ERROR.TooMany:
      return t.tooMany(MAX_RECIPES_PER_HOUSEHOLD);
    default:
      // The DTO's own 400 for a malformed URL carries no code.
      return error.status === 400 ? t.invalidUrl : messages.errors.unreachable;
  }
}
