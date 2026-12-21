import { STORE_PROVIDER, type StoreProviderInfo } from '@pantry-pal/shared';

import { messages } from '../../i18n/messages';

/**
 * How a store is named on screen: the demo store in the page's language, ATB
 * in the alphabet of the page's language (АТБ, ATB), any other by the name it
 * gives itself, which is a brand and stays as it is.
 */
export function storeName(provider: Pick<StoreProviderInfo, 'code' | 'name'>): string {
  switch (provider.code) {
    case STORE_PROVIDER.Demo:
      return messages.order.demoStore;
    case STORE_PROVIDER.Atb:
      return messages.order.atbStore;
    default:
      return provider.name;
  }
}
