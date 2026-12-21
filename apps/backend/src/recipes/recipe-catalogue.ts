import { readdir, readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';

import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { IngredientsRepository } from '@pantry-pal/db';
import type { RecipeCatalogueSummary } from '@pantry-pal/shared';

import { RecipesService } from './recipes.service';

/**
 * The starter catalogue: recipes the backend ships, written for this app and
 * translated, so every household has recommendations from its first day.
 *
 * `catalogue/<slug>/en.cook` is a recipe as written, and every other
 * `<language>.cook` beside it a translation. Nest copies the files into
 * `dist` (`nest-cli.json`'s `assets`).
 */
export const CATALOGUE_DIRECTORY = join(__dirname, 'catalogue');

/** The language every catalogue recipe is written in first: readers of any other fall back to it. */
export const CATALOGUE_ORIGINAL_LOCALE = 'en';

/** One recipe of the catalogue, as its files hold it. */
export interface CatalogueRecipe {
  slug: string;
  source: string;
  /** By language: `uk`, `ru`. */
  translations: Record<string, string>;
}

/** Reads every recipe of a catalogue directory, by slug. A directory without `en.cook` is skipped. */
export async function readCatalogue(directory: string): Promise<CatalogueRecipe[]> {
  const slugs = (await readdir(directory, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .toSorted();

  const recipes = await Promise.all(
    slugs.map(async (slug): Promise<CatalogueRecipe | null> => {
      const files = (await readdir(join(directory, slug))).filter((name) => name.endsWith('.cook'));
      const texts = await Promise.all(
        files.map(
          async (file) =>
            [basename(file, '.cook'), await readFile(join(directory, slug, file), 'utf8')] as const,
        ),
      );
      const byLocale = new Map(texts);
      const source = byLocale.get(CATALOGUE_ORIGINAL_LOCALE);
      if (source === undefined) return null;
      byLocale.delete(CATALOGUE_ORIGINAL_LOCALE);
      return { slug, source, translations: Object.fromEntries(byLocale) };
    }),
  );
  return recipes.filter((recipe) => recipe !== null);
}

/**
 * Keeps the catalogue's recommendations in step with the files: on every boot,
 * and on `POST /admin/recipes/catalogue`. A recipe whose texts changed is
 * written anew and its ingredients matched again; one that did not is left
 * alone, so a boot costs a read. Nothing is deleted: a recipe taken out of the
 * catalogue stays, as households may have saved it.
 *
 * At boot it waits for the ingredients: recipes written before
 * `pnpm db:ingredients` would match nothing. Syncing never holds up the boot,
 * and a failure is logged, not thrown.
 */
@Injectable()
export class RecipeCatalogue implements OnApplicationBootstrap {
  private readonly logger = new Logger(RecipeCatalogue.name);

  constructor(
    private readonly recipes: RecipesService,
    private readonly ingredients: IngredientsRepository,
  ) {}

  onApplicationBootstrap(): void {
    void this.syncAtBoot();
  }

  async sync(): Promise<RecipeCatalogueSummary> {
    return this.recipes.syncCatalogue(await readCatalogue(CATALOGUE_DIRECTORY));
  }

  private async syncAtBoot(): Promise<void> {
    try {
      if ((await this.ingredients.count()) === 0) {
        this.logger.warn(
          'Recipe catalogue not synced: import the ingredients first (pnpm db:ingredients), then restart or POST /admin/recipes/catalogue',
        );
        return;
      }
      const { created, updated, unchanged } = await this.sync();
      this.logger.log(
        `Recipe catalogue: ${created} added, ${updated} updated, ${unchanged} as they were`,
      );
    } catch (error) {
      this.logger.error(`Recipe catalogue not synced: ${String(error)}`);
    }
  }
}
