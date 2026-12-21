import type {
  Recipe,
  RecipeDocument,
  RecipeQuantity,
  RecipeStepItem,
  RecipeSummary,
} from '@pantry-pal/shared';

/*
 * Recipes in the shape an assistant reads best: no timestamps or image URLs,
 * steps as plain sentences, and each listed ingredient with whether the
 * household has it, so "what can I cook?" needs one read.
 */

const amountOf = (quantity: RecipeQuantity | null): string | null =>
  quantity === null ? null : [quantity.text, quantity.unit].filter(Boolean).join(' ') || null;

/** A recipe in a list: whose it is and how much of it is at home. */
export function listedRecipe(summary: RecipeSummary) {
  return {
    id: summary.id,
    title: summary.title,
    own: summary.householdId !== null,
    favourite: summary.favourite,
    ingredients: summary.ingredientCount,
    atHome: summary.inStockCount,
    ...(summary.servings !== null && { servings: summary.servings }),
    ...(summary.time !== null && { time: summary.time }),
  };
}

/** One step's words, ingredients named as the step reads them, cookware and timers inline. */
function stepText(document: RecipeDocument, items: readonly RecipeStepItem[]): string {
  return items
    .map((item) => {
      switch (item.type) {
        case 'text':
          return item.value;
        case 'ingredient': {
          const ingredient = document.ingredients[item.index];
          return ingredient === undefined ? '' : (ingredient.alias ?? ingredient.name);
        }
        case 'cookware':
          return document.cookware[item.index]?.name ?? '';
        case 'timer': {
          const timer = document.timers[item.index];
          return timer === undefined ? '' : (amountOf(timer.quantity) ?? timer.name ?? '');
        }
      }
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * A whole recipe, in the language the reader was served: its listed
 * ingredients with amounts and whether each is at home, its steps by section,
 * and the Cooklang text it was parsed from.
 */
export function readRecipe(recipe: Recipe) {
  const { document } = recipe;
  return {
    id: recipe.id,
    title: recipe.title,
    language: recipe.locale,
    own: recipe.householdId !== null,
    favourite: recipe.favourite,
    ...(document.description !== null && { description: document.description }),
    ...(document.servings !== null && { servings: document.servings }),
    ...(document.time !== null && { time: document.time }),
    ...(recipe.sourceUrl !== null && { sourceUrl: recipe.sourceUrl }),
    ingredients: document.ingredients.flatMap((ingredient, index) =>
      ingredient.listed
        ? [
            {
              name: ingredient.name,
              amount: amountOf(ingredient.quantity),
              ...(ingredient.note !== null && { note: ingredient.note }),
              ingredientId: ingredient.ingredientId ?? null,
              atHome: recipe.inStock[index] === true,
              ...(recipe.staple[index] === true && { staple: true }),
              ...(recipe.similar[index] === true && { onlySomethingLikeIt: true }),
            },
          ]
        : [],
    ),
    sections: document.sections.map((section) => {
      const steps = section.content.flatMap((content) =>
        content.type === 'step' ? [stepText(document, content.items)] : [],
      );
      return section.name === null ? { steps } : { name: section.name, steps };
    }),
    source: recipe.source,
  };
}

/** The listed ingredient names a recipe's text has that matched no ingredient. */
export function unmatchedNames(recipe: Recipe): string[] {
  return [
    ...new Set(
      recipe.document.ingredients
        .filter((ingredient) => ingredient.listed && ingredient.ingredientId == null)
        .map((ingredient) => ingredient.name),
    ),
  ];
}
