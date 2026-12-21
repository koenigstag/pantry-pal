import { Module } from '@nestjs/common';

import { IngredientNameIndex } from './ingredient-name-index';
import { IngredientsController } from './ingredients.controller';
import { IngredientsService } from './ingredients.service';

@Module({
  controllers: [IngredientsController],
  providers: [IngredientsService, IngredientNameIndex],
  // Items and imports tag what they create by its name.
  exports: [IngredientNameIndex],
})
export class IngredientsModule {}
