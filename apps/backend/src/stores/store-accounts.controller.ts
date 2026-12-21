import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { StoreAccount } from '@pantry-pal/shared';
import { ConfirmStoreSignInDto, StartStoreSignInDto } from '@pantry-pal/shared/dto';

import { STORE_SIGN_IN_CODES, STORE_SIGN_INS } from '../auth/rate-limits';
import { CurrentUser, type AuthenticatedUser } from '../common/request-context';
import { StoresService } from './stores.service';

/**
 * The caller's own accounts at stores that order into one (ATB): linked by
 * signing in there by phone, through this server. The user's, not a
 * household's, so no household in the path.
 */
@Controller('me/store-accounts')
export class StoreAccountsController {
  constructor(private readonly stores: StoresService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser): Promise<StoreAccount[]> {
    return this.stores.accountsOf(user.id);
  }

  /** Asks the store to text a code to the phone. 202: the sign-in now waits for it. */
  @Post(':provider/sign-in')
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(ThrottlerGuard)
  @Throttle(STORE_SIGN_INS)
  startSignIn(
    @CurrentUser() user: AuthenticatedUser,
    @Param('provider') provider: string,
    @Body() dto: StartStoreSignInDto,
  ): Promise<void> {
    return this.stores.startSignIn(user, provider, dto);
  }

  /** The code from the SMS: the account is linked. */
  @Post(':provider/confirm')
  @HttpCode(HttpStatus.OK)
  @UseGuards(ThrottlerGuard)
  @Throttle(STORE_SIGN_IN_CODES)
  confirmSignIn(
    @CurrentUser() user: AuthenticatedUser,
    @Param('provider') provider: string,
    @Body() dto: ConfirmStoreSignInDto,
  ): Promise<StoreAccount> {
    return this.stores.confirmSignIn(user, provider, dto);
  }

  /** Forgets the account here; the store's own session is left to the store. */
  @Delete(':provider')
  @HttpCode(HttpStatus.NO_CONTENT)
  unlink(
    @CurrentUser() user: AuthenticatedUser,
    @Param('provider') provider: string,
  ): Promise<void> {
    return this.stores.unlink(user, provider);
  }
}
