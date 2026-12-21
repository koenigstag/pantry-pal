import { Module } from '@nestjs/common';

import { HouseholdsModule } from '../households/households.module';
import { ShoppingListsModule } from '../shopping-lists/shopping-lists.module';
import { SecretBox } from './secret-box';
import { StoreAccountsController } from './store-accounts.controller';
import { StoreProviders } from './store-providers';
import { StoresController } from './stores.controller';
import { StoresService } from './stores.service';

/**
 * Online stores: the providers `STORE_PROVIDERS` enables, and ordering a
 * shopping list from one. Imports `ShoppingListsModule` to tick off what an
 * order sent, through its service and broadcasts.
 */
@Module({
  imports: [HouseholdsModule, ShoppingListsModule],
  controllers: [StoresController, StoreAccountsController],
  providers: [StoreProviders, SecretBox, StoresService],
})
export class StoresModule {}
