import { STORE_PROVIDER, type StoreProviderInfo } from '@pantry-pal/shared';

import { messages } from '../../i18n/messages';

/**
 * How a store is named on screen: the demo store in the page's language, any
 * other by the name it gives itself, which is a brand and stays as it is.
 */
export function storeName(provider: StoreProviderInfo): string {
  return provider.code === STORE_PROVIDER.Demo ? messages.order.demoStore : provider.name;
}
