import { Module } from '@nestjs/common';

import { ChangesModule } from '../changes/changes.module';
import { HouseholdsModule } from '../households/households.module';
import { OAuthModule } from '../oauth/oauth.module';
import { RecipesModule } from '../recipes/recipes.module';
import { McpToolsService } from './mcp-tools.service';

/** The MCP server's tools; `mountMcp` serves them, behind `OAuthModule`'s tokens. */
@Module({
  imports: [OAuthModule, HouseholdsModule, ChangesModule, RecipesModule],
  providers: [McpToolsService],
})
export class McpModule {}
