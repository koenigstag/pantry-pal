import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { STORE_PROVIDER, type StoreProviderCode } from '@pantry-pal/shared';

import { AtbStoreProvider } from './providers/atb/atb-store';
import { DemoStoreProvider } from './providers/demo-store';
import type { StoreProvider } from './store-provider';

/** Each known store's provider. A new store is a code in shared, a class in `providers/`, and a case here. */
function createProvider(code: StoreProviderCode): StoreProvider {
  switch (code) {
    case STORE_PROVIDER.Demo:
      return new DemoStoreProvider();
    case STORE_PROVIDER.Atb:
      return new AtbStoreProvider();
  }
}

/** The stores this server offers: the providers `STORE_PROVIDERS` enables, in that order. */
@Injectable()
export class StoreProviders implements OnModuleInit {
  private readonly logger = new Logger(StoreProviders.name);
  private readonly byCode: ReadonlyMap<string, StoreProvider>;
  private readonly generatedSecretKey: boolean;

  constructor(config: ConfigService) {
    this.generatedSecretKey = config.getOrThrow<boolean>('stores.generatedSecretKey');
    this.byCode = new Map(
      config
        .getOrThrow<StoreProviderCode[]>('stores.providers')
        .map((code) => [code, createProvider(code)]),
    );
  }

  onModuleInit(): void {
    const codes = [...this.byCode.keys()];
    this.logger.log(
      codes.length === 0
        ? 'Ordering from stores is off: STORE_PROVIDERS names none'
        : `Lists can be ordered from: ${codes.join(', ')}`,
    );
    if (this.generatedSecretKey && this.list().some((provider) => provider.signIn !== undefined)) {
      this.logger.warn(
        'STORE_SECRET_KEY is not set: accounts linked at stores are encrypted with a key ' +
          'generated for this process, so everyone is signed out of them when it restarts.',
      );
    }
  }

  list(): StoreProvider[] {
    return [...this.byCode.values()];
  }

  /** The provider of `code`, while this server offers it. */
  get(code: string): StoreProvider | undefined {
    return this.byCode.get(code);
  }
}
