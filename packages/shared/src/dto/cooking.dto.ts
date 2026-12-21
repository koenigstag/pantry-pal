import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

import {
  FULL_FILL_PERCENT,
  MAX_COOK_LINES,
  MAX_COOK_SERVINGS,
  MAX_COOK_UNIT_CHANGES,
  MAX_INGREDIENT_ID_LENGTH,
  MAX_ITEM_NAME_LENGTH,
  MAX_RECIPE_SHOPPING_ITEMS,
  MIN_FILL_PERCENT,
} from '../constants';
import { IsOmittable, Trim } from './decorators';

/*
 * Cooking from a recipe: what a household always has, items it means by a
 * missing ingredient, buying what is missing, and "Cooked", which takes a
 * recipe's ingredients off the shelves.
 */

/** `GET .../cooking/candidates?ingredientId=`: the items that may be it. */
export class IngredientCandidatesQueryDto {
  @IsString()
  @Length(1, MAX_INGREDIENT_ID_LENGTH)
  ingredientId!: string;
}

/** One missing ingredient to buy: what it is, and its name in the reader's recipe. */
export class RecipeShoppingItemDto {
  @IsString()
  @Length(1, MAX_INGREDIENT_ID_LENGTH)
  ingredientId!: string;

  /** Used when the ingredient has no name in the reader's language. */
  @Trim()
  @IsString()
  @Length(1, MAX_ITEM_NAME_LENGTH)
  name!: string;
}

/** `POST .../cooking/shopping`: missing ingredients onto a list, the first in use by default. */
export class RecipeShoppingDto {
  @IsOmittable()
  @IsUUID()
  listId?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_RECIPE_SHOPPING_ITEMS)
  @ValidateNested({ each: true })
  @Type(() => RecipeShoppingItemDto)
  items!: RecipeShoppingItemDto[];
}

/** `POST .../recipes/:recipeId/cook/preview`. */
export class CookPreviewDto {
  /** The servings cooked; the recipe's own when omitted. */
  @IsOmittable()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_COOK_SERVINGS)
  servings?: number;
}

/** One unit to change, as the preview proposed it: what it holds now, and after. */
export class CookUnitChangeDto {
  @IsUUID()
  subItemId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(MIN_FILL_PERCENT)
  @Max(FULL_FILL_PERCENT)
  fillBefore!: number;

  /** 0: used up. */
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(FULL_FILL_PERCENT)
  fillAfter!: number;
}

export class CookLineDto {
  @IsUUID()
  itemId!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_COOK_UNIT_CHANGES)
  @ValidateNested({ each: true })
  @Type(() => CookUnitChangeDto)
  changes!: CookUnitChangeDto[];
}

/**
 * `POST .../recipes/:recipeId/cook`: the lines the user kept from the preview,
 * under a key the client chose for this confirmation, so that sending it again
 * applies nothing twice.
 */
export class CookRecipeDto {
  @IsUUID()
  key!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_COOK_LINES)
  @ValidateNested({ each: true })
  @Type(() => CookLineDto)
  lines!: CookLineDto[];
}
