import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import type {
  CookUndoResult,
  Ingredient,
  IngredientItemSuggestion,
  RecipeShoppingResult,
} from '@pantry-pal/shared';
import { IngredientCandidatesQueryDto, RecipeShoppingDto } from '@pantry-pal/shared/dto';

import {
  CurrentMembership,
  CurrentUser,
  type AuthenticatedUser,
  type Membership,
} from '../common/request-context';
import { HouseholdAccessGuard } from '../households/household-access.guard';
import { CookingService } from './cooking.service';

/**
 * Cooking beside a household's recipes: what it always has, the items it may
 * mean by a missing ingredient, buying what is missing, and undoing "Cooked".
 */
@UseGuards(HouseholdAccessGuard)
@Controller('households/:householdId/cooking')
export class CookingController {
  constructor(private readonly cooking: CookingService) {}

  /** The ingredients the household always has, named in the caller's language. */
  @Get('staples')
  staples(
    @CurrentMembership() membership: Membership,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<Ingredient[]> {
    return this.cooking.listStaples(membership, user.locale);
  }

  /** `:ingredientId` is a taxonomy id, `en:salt`, percent-encoded or not. */
  @Put('staples/:ingredientId')
  @HttpCode(HttpStatus.NO_CONTENT)
  addStaple(
    @CurrentMembership() membership: Membership,
    @Param('ingredientId') ingredientId: string,
  ): Promise<void> {
    return this.cooking.setStaple(membership, ingredientId, true);
  }

  @Delete('staples/:ingredientId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeStaple(
    @CurrentMembership() membership: Membership,
    @Param('ingredientId') ingredientId: string,
  ): Promise<void> {
    return this.cooking.setStaple(membership, ingredientId, false);
  }

  /** Untagged items on the shelves that may be `ingredientId`, best first. */
  @Get('candidates')
  candidates(
    @CurrentMembership() membership: Membership,
    @Query() query: IngredientCandidatesQueryDto,
  ): Promise<IngredientItemSuggestion[]> {
    return this.cooking.candidates(membership, query.ingredientId);
  }

  /** Missing ingredients onto a shopping list. */
  @Post('shopping')
  @HttpCode(HttpStatus.OK)
  shopping(
    @CurrentMembership() membership: Membership,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RecipeShoppingDto,
  ): Promise<RecipeShoppingResult> {
    return this.cooking.buy(membership, user, dto);
  }

  /** Puts back what a "Cooked" took, where nothing changed since. */
  @Post('cooks/:cookId/undo')
  @HttpCode(HttpStatus.OK)
  undo(
    @CurrentMembership() membership: Membership,
    @Param('cookId', ParseUUIDPipe) cookId: string,
  ): Promise<CookUndoResult> {
    return this.cooking.undo(membership, cookId);
  }
}
