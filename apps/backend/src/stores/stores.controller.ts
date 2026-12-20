import {
  Body,
  Controller,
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
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type {
  ShoppingListStore,
  StoreOrder,
  StoreOrderDraft,
  StoreOverview,
  StoreProduct,
} from '@pantry-pal/shared';
import {
  PlaceStoreOrderDto,
  SearchStoreProductsQueryDto,
  SetShoppingListStoreDto,
} from '@pantry-pal/shared/dto';

import { STORE_LOOKUPS, STORE_ORDERS } from '../auth/rate-limits';
import {
  CurrentMembership,
  CurrentUser,
  type AuthenticatedUser,
  type Membership,
} from '../common/request-context';
import { HouseholdAccessGuard } from '../households/household-access.guard';
import { StoresService } from './stores.service';

/**
 * Ordering shopping lists from online stores. Every route is the household's,
 * for any member; those that reach a store are rate-limited per account.
 */
@UseGuards(HouseholdAccessGuard)
@Controller('households/:householdId')
export class StoresController {
  constructor(private readonly stores: StoresService) {}

  /** The stores this server orders from, and which lists have one. */
  @Get('stores')
  overview(@CurrentMembership() membership: Membership): Promise<StoreOverview> {
    return this.stores.overview(membership);
  }

  /** A store's catalog, searched in the caller's language. */
  @Get('stores/:provider/products')
  @UseGuards(ThrottlerGuard)
  @Throttle(STORE_LOOKUPS)
  search(
    @CurrentUser() user: AuthenticatedUser,
    @Param('provider') provider: string,
    @Query() query: SearchStoreProductsQueryDto,
  ): Promise<StoreProduct[]> {
    return this.stores.search(user, provider, query.q);
  }

  /** Binds the list to a store, or with `null` to none. */
  @Put('shopping-lists/:listId/store')
  setStore(
    @CurrentMembership() membership: Membership,
    @Param('listId', ParseUUIDPipe) listId: string,
    @Body() dto: SetShoppingListStoreDto,
  ): Promise<ShoppingListStore> {
    return this.stores.setListStore(membership, listId, dto);
  }

  /** The order form: each entry still to buy, matched to one of the store's products. */
  @Get('shopping-lists/:listId/order-draft')
  @UseGuards(ThrottlerGuard)
  @Throttle(STORE_LOOKUPS)
  draft(
    @CurrentMembership() membership: Membership,
    @CurrentUser() user: AuthenticatedUser,
    @Param('listId', ParseUUIDPipe) listId: string,
  ): Promise<StoreOrderDraft> {
    return this.stores.draft(membership, user, listId);
  }

  /** The list's orders, newest first. */
  @Get('shopping-lists/:listId/orders')
  orders(
    @CurrentMembership() membership: Membership,
    @Param('listId', ParseUUIDPipe) listId: string,
  ): Promise<StoreOrder[]> {
    return this.stores.ordersFor(membership, listId);
  }

  /**
   * Sends the order to the list's store. 200 rather than 201: sent again, it
   * answers with the order the first request made.
   */
  @Post('shopping-lists/:listId/orders')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @Throttle(STORE_ORDERS)
  place(
    @CurrentMembership() membership: Membership,
    @CurrentUser() user: AuthenticatedUser,
    @Param('listId', ParseUUIDPipe) listId: string,
    @Body() dto: PlaceStoreOrderDto,
  ): Promise<StoreOrder> {
    return this.stores.place(membership, user, listId, dto);
  }
}
