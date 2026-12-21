import { Module } from '@nestjs/common';

import { HouseholdsModule } from '../households/households.module';
import { IngredientsModule } from '../ingredients/ingredients.module';
import { DataController } from './data.controller';
import { ExportService } from './export.service';
import { ImportService } from './import.service';

@Module({
  imports: [HouseholdsModule, IngredientsModule],
  controllers: [DataController],
  providers: [ExportService, ImportService],
  // The text assistant adds items as an import does.
  exports: [ImportService],
})
export class DataModule {}
