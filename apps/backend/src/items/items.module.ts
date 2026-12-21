import { Module } from '@nestjs/common';

import { HouseholdsModule } from '../households/households.module';
import { IngredientsModule } from '../ingredients/ingredients.module';
import { ItemsController } from './items.controller';
import { ItemsService } from './items.service';

@Module({
  imports: [HouseholdsModule, IngredientsModule],
  controllers: [ItemsController],
  providers: [ItemsService],
  exports: [ItemsService],
})
export class ItemsModule {}
