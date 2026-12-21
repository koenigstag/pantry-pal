import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { AdminModule } from './admin/admin.module';
import { AssistantModule } from './assistant/assistant.module';
import { AuthModule } from './auth/auth.module';
import { CategoriesModule } from './categories/categories.module';
import { configuration } from './config/configuration';
import { DataModule } from './data/data.module';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health/health.controller';
import { HouseholdsModule } from './households/households.module';
import { IngredientsModule } from './ingredients/ingredients.module';
import { ItemsModule } from './items/items.module';
import { LocationsModule } from './locations/locations.module';
import { McpModule } from './mcp/mcp.module';
import { OAuthModule } from './oauth/oauth.module';
import { PushModule } from './push/push.module';
import { ChangeFeedModule } from './realtime/change-feed';
import { RealtimeModule } from './realtime/realtime.module';
import { RecipesModule } from './recipes/recipes.module';
import { ShoppingListsModule } from './shopping-lists/shopping-lists.module';
import { StoresModule } from './stores/stores.module';
import { SyncModule } from './sync/sync.module';
import { UnitsModule } from './units/units.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [configuration],
      // `.env.local` holds developer-specific overrides and is git-ignored.
      envFilePath: ['.env.local', '.env'],
    }),
    DatabaseModule,
    ChangeFeedModule,
    PushModule,
    AuthModule,
    UnitsModule,
    CategoriesModule,
    IngredientsModule,
    HouseholdsModule,
    LocationsModule,
    ItemsModule,
    ShoppingListsModule,
    StoresModule,
    SyncModule,
    DataModule,
    AssistantModule,
    OAuthModule,
    McpModule,
    RecipesModule,
    AdminModule,
    RealtimeModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
