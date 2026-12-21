import { Module } from '@nestjs/common';

import { ChangesModule } from '../changes/changes.module';
import { HouseholdsModule } from '../households/households.module';
import { IngredientsModule } from '../ingredients/ingredients.module';
import { ItemsModule } from '../items/items.module';
import { CookingController } from './cooking.controller';
import { CookingService } from './cooking.service';
import { IngredientLinker } from './ingredient-linker';
import { OwnIngredientsService } from './own-ingredients.service';
import { RecipeCatalogue } from './recipe-catalogue';
import { RecipesController } from './recipes.controller';
import { RecipesService } from './recipes.service';

@Module({
  // Cooking writes through the items service, and buys as the assistants do.
  imports: [HouseholdsModule, IngredientsModule, ItemsModule, ChangesModule],
  controllers: [RecipesController, CookingController],
  providers: [
    RecipesService,
    IngredientLinker,
    CookingService,
    RecipeCatalogue,
    OwnIngredientsService,
  ],
  exports: [RecipesService, RecipeCatalogue, OwnIngredientsService],
})
export class RecipesModule {}
