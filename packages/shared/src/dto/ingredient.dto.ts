import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsString,
  Length,
  ValidateNested,
} from 'class-validator';

import {
  MAX_CATEGORY_CODE_LENGTH,
  MAX_INGREDIENT_ID_LENGTH,
  MAX_INGREDIENT_LOOKUP_IDS,
  MAX_INGREDIENT_QUERY_LENGTH,
  MAX_ITEM_NAME_LENGTH,
  MAX_OWN_INGREDIENT_NAMES,
  MAX_OWN_INGREDIENT_PARENTS,
} from '../constants';
import { SUPPORTED_LANGUAGES } from '../utils/locale';
import { IsNullable, IsOmittable, Trim } from './decorators';

/**
 * `GET /ingredients` query: a search (`q`) or a lookup (`ids`), exactly one of
 * them, answered in `lang`. The language is in the URL rather than read from
 * the account, so a cached answer is never one in another language.
 */
export class IngredientsQueryDto {
  /** What the user typed: any name, in any language the app speaks. */
  @IsOmittable()
  @Trim()
  @IsString()
  @Length(1, MAX_INGREDIENT_QUERY_LENGTH)
  q?: string;

  /**
   * Ids to name, repeated (`?ids=en:milk&ids=en:egg`) or comma-separated. Ids
   * hold no commas.
   */
  @IsOmittable()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.split(',').filter((id) => id !== '') : value,
  )
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_INGREDIENT_LOOKUP_IDS)
  @IsString({ each: true })
  @Length(1, MAX_INGREDIENT_ID_LENGTH, { each: true })
  ids?: string[];

  /** A language of `SUPPORTED_LOCALES`, without its region: `uk`, `fr`. */
  @IsIn([...SUPPORTED_LANGUAGES])
  lang!: string;
}

/** One name of a household's own ingredient, in one of the app's languages. */
export class OwnIngredientNameDto {
  /** A language of `SUPPORTED_LOCALES`, without its region: `uk`, `fr`. */
  @IsIn([...SUPPORTED_LANGUAGES])
  language!: string;

  @Trim()
  @IsString()
  @Length(1, MAX_ITEM_NAME_LENGTH)
  name!: string;
}

/**
 * A household's own ingredient, for what the taxonomy lacks (pelmeni). The
 * first name in each language is its primary one, the rest synonyms. The
 * server wants one in English and one in the language of whoever adds it, and
 * checks that the parents and the category exist.
 */
export class CreateOwnIngredientDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_OWN_INGREDIENT_NAMES)
  @ValidateNested({ each: true })
  @Type(() => OwnIngredientNameDto)
  names!: OwnIngredientNameDto[];

  /** More general ingredients it is one of: `en:dumpling` for pelmeni. */
  @IsArray()
  @ArrayMaxSize(MAX_OWN_INGREDIENT_PARENTS)
  @IsString({ each: true })
  @Length(1, MAX_INGREDIENT_ID_LENGTH, { each: true })
  parentIds!: string[];

  /** The category its items most likely belong in, or `null`. */
  @IsNullable()
  @IsString()
  @Length(1, MAX_CATEGORY_CODE_LENGTH)
  category!: string | null;
}
