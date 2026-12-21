import {
  IMPORT_FILE_FIELD,
  SYNC_COLLECTION,
  type AssistantAction,
  type AssistantApplyResult,
  type AssistantInterpretation,
  type AssistantStatus,
  type AuthSession,
  type OAuthConnections,
  type OAuthConsentRequest,
  type OAuthRedirect,
  type Category,
  type CurrentUser,
  type ImportSource,
  type ImportSummary,
  type CookPreview,
  type CookResult,
  type CookUndoResult,
  type Ingredient,
  type IngredientItemSuggestion,
  type IngredientMatch,
  type ItemIngredientsResult,
  type PantryItem,
  type PantryLocation,
  type PushDevice,
  type PushStatus,
  type PushTestResult,
  type Recipe,
  type RecipeShoppingResult,
  type RecipeSummary,
  type ShoppingList,
  type ShoppingListEntriesChange,
  type ShoppingListEntry,
  type ShoppingLists,
  type ShoppingListStore,
  type StoreAccount,
  type StoreOrder,
  type StoreOrderDraft,
  type StoreOverview,
  type StoreProduct,
  type SyncCheckpoint,
  type SyncCollection,
  type SyncPullPayload,
  type SyncPushCollection,
  type SyncPushResult,
  type SyncPushRow,
  type Unit,
  type UserHousehold,
} from '@pantry-pal/shared';
import type {
  AddShoppingListEntriesDto,
  ChangePasswordDto,
  CookPreviewDto,
  CookRecipeDto,
  CreateHouseholdDto,
  CreatePantryItemDto,
  CreateShoppingListDto,
  DevSignInDto,
  ImportRecipeDto,
  PlaceStoreOrderDto,
  PutAwayShoppingListEntriesDto,
  RecipeShoppingDto,
  RegisterPushDeviceDto,
  SignInDto,
  SignUpDto,
  UpdateHouseholdDto,
  UpdateMeDto,
  UpdatePantryItemDto,
  SetShoppingListStoreDto,
  UpdateShoppingListEntryDto,
  UpsertLocationsDto,
  UpsertShoppingListsDto,
} from '@pantry-pal/shared/dto';

import { messages } from '../i18n/messages';
import { ApiError, receive, send } from './http';
import { accessTokenOrStored, refreshAccessToken } from './session';

export { ApiError } from './http';

/**
 * A call as the signed-in user, given the access token.
 *
 * The access token is refreshed before it expires, so a 401 means the server
 * refused it early, after restarting with a new signing key, say. The token is
 * then refreshed and the call made once more. A refresh the server refuses
 * ends the session, and the app returns to the sign-in page.
 */
async function authorized<T>(call: (accessToken: string) => Promise<T>): Promise<T> {
  const token = await accessTokenOrStored();
  if (token === null) throw new ApiError(messages.auth.sessionEnded, 401);

  try {
    return await call(token);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;

    const replacement = await refreshAccessToken(token);
    if (replacement === null) throw error;
    return call(replacement);
  }
}

/** A request as the signed-in user, answered with JSON. */
function request<T>(path: string, init?: RequestInit): Promise<T> {
  return authorized((token) => send<T>(path, init, token));
}

const household = (householdId: string): string => `/households/${encodeURIComponent(householdId)}`;

const shoppingList = (householdId: string, listId: string): string =>
  `${household(householdId)}/shopping-lists/${encodeURIComponent(listId)}`;

export const pantryApi = {
  me: (): Promise<CurrentUser> => request<CurrentUser>('/me'),

  updateMe: (dto: UpdateMeDto): Promise<CurrentUser> =>
    request<CurrentUser>('/me', { method: 'PATCH', body: JSON.stringify(dto) }),

  /** 403 for a wrong current password. The account's other sessions end. */
  changePassword: (dto: ChangePasswordDto): Promise<void> =>
    request<void>('/me/password', { method: 'POST', body: JSON.stringify(dto) }),

  listHouseholds: (): Promise<UserHousehold[]> => request<UserHousehold[]>('/households'),

  createHousehold: (dto: CreateHouseholdDto): Promise<UserHousehold> =>
    request<UserHousehold>('/households', { method: 'POST', body: JSON.stringify(dto) }),

  /** Owners only: 403 for a member. */
  updateHousehold: (householdId: string, dto: UpdateHouseholdDto): Promise<UserHousehold> =>
    request<UserHousehold>(household(householdId), {
      method: 'PATCH',
      body: JSON.stringify(dto),
    }),

  listUnits: (): Promise<Unit[]> => request<Unit[]>('/units'),

  listCategories: (): Promise<Category[]> => request<Category[]>('/categories'),

  /** Ingredients any of whose names match `q`, best first, named in `lang`. */
  searchIngredients: (q: string, lang: string): Promise<IngredientMatch[]> =>
    request<IngredientMatch[]>(`/ingredients?${new URLSearchParams({ q, lang })}`),

  /** The named ingredients, in `lang`; ids the server does not know are left out. */
  lookupIngredients: (ids: readonly string[], lang: string): Promise<Ingredient[]> =>
    request<Ingredient[]>(`/ingredients?${new URLSearchParams({ ids: ids.join(','), lang })}`),

  listLocations: (householdId: string): Promise<PantryLocation[]> =>
    request<PantryLocation[]>(`${household(householdId)}/locations`),

  /** The locations editor's save: every location in its new order. 409 when the list was stale. */
  upsertLocations: (householdId: string, dto: UpsertLocationsDto): Promise<PantryLocation[]> =>
    request<PantryLocation[]>(`${household(householdId)}/locations`, {
      method: 'PUT',
      body: JSON.stringify(dto),
    }),

  listItems: (householdId: string): Promise<PantryItem[]> =>
    request<PantryItem[]>(`${household(householdId)}/items`),

  createItem: (householdId: string, dto: CreatePantryItemDto): Promise<PantryItem> =>
    request<PantryItem>(`${household(householdId)}/items`, {
      method: 'POST',
      body: JSON.stringify(dto),
    }),

  updateItem: (householdId: string, id: string, dto: UpdatePantryItemDto): Promise<PantryItem> =>
    request<PantryItem>(`${household(householdId)}/items/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
    }),

  removeItem: (householdId: string, id: string): Promise<void> =>
    request<void>(`${household(householdId)}/items/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  /** Every list, every entry, and the items the entries name — used-up ones included. */
  listShoppingLists: (householdId: string): Promise<ShoppingLists> =>
    request<ShoppingLists>(`${household(householdId)}/shopping-lists`),

  /** 409 when the household has a list of that name, or has as many lists as it may. */
  createShoppingList: (householdId: string, dto: CreateShoppingListDto): Promise<ShoppingList> =>
    request<ShoppingList>(`${household(householdId)}/shopping-lists`, {
      method: 'POST',
      body: JSON.stringify(dto),
    }),

  /** The shopping lists editor's save: every list in its new order. 409 when the set was stale. */
  upsertShoppingLists: (
    householdId: string,
    dto: UpsertShoppingListsDto,
  ): Promise<ShoppingList[]> =>
    request<ShoppingList[]>(`${household(householdId)}/shopping-lists`, {
      method: 'PUT',
      body: JSON.stringify(dto),
    }),

  /** Answers with the entries it created: items already on the list are left alone. */
  addShoppingListEntries: (
    householdId: string,
    listId: string,
    dto: AddShoppingListEntriesDto,
  ): Promise<ShoppingListEntriesChange> =>
    request<ShoppingListEntriesChange>(`${shoppingList(householdId, listId)}/entries`, {
      method: 'POST',
      body: JSON.stringify(dto),
    }),

  updateShoppingListEntry: (
    householdId: string,
    listId: string,
    entryId: string,
    dto: UpdateShoppingListEntryDto,
  ): Promise<ShoppingListEntry> =>
    request<ShoppingListEntry>(
      `${shoppingList(householdId, listId)}/entries/${encodeURIComponent(entryId)}`,
      { method: 'PATCH', body: JSON.stringify(dto) },
    ),

  removeShoppingListEntry: (householdId: string, listId: string, entryId: string): Promise<void> =>
    request<void>(`${shoppingList(householdId, listId)}/entries/${encodeURIComponent(entryId)}`, {
      method: 'DELETE',
    }),

  /** Restocks the ticked-off entries and takes them off the list; 409 when the list changed. */
  putAwayShoppingListEntries: (
    householdId: string,
    listId: string,
    dto: PutAwayShoppingListEntriesDto,
  ): Promise<PantryItem[]> =>
    request<PantryItem[]>(`${shoppingList(householdId, listId)}/put-away`, {
      method: 'POST',
      body: JSON.stringify(dto),
    }),

  /** Asks a store that signs in by phone to text a code; the sign-in then waits for it. */
  startStoreSignIn: (provider: string, phone: string): Promise<void> =>
    request<void>(`/me/store-accounts/${encodeURIComponent(provider)}/sign-in`, {
      method: 'POST',
      body: JSON.stringify({ phone }),
    }),

  /** The code from the store's SMS: the account is linked. */
  confirmStoreSignIn: (provider: string, code: string): Promise<StoreAccount> =>
    request<StoreAccount>(`/me/store-accounts/${encodeURIComponent(provider)}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),

  /** Forgets the caller's account at a store. */
  unlinkStoreAccount: (provider: string): Promise<void> =>
    request<void>(`/me/store-accounts/${encodeURIComponent(provider)}`, { method: 'DELETE' }),

  /** The stores the server orders from, and which lists have one. */
  storeOverview: (householdId: string): Promise<StoreOverview> =>
    request<StoreOverview>(`${household(householdId)}/stores`),

  /** Binds a list to a store, or with `null` to none. */
  setShoppingListStore: (
    householdId: string,
    listId: string,
    dto: SetShoppingListStoreDto,
  ): Promise<ShoppingListStore> =>
    request<ShoppingListStore>(`${shoppingList(householdId, listId)}/store`, {
      method: 'PUT',
      body: JSON.stringify(dto),
    }),

  /** A store's catalog, searched in the user's language. */
  searchStore: (householdId: string, provider: string, query: string): Promise<StoreProduct[]> =>
    request<StoreProduct[]>(
      `${household(householdId)}/stores/${encodeURIComponent(provider)}/products?${new URLSearchParams({ q: query })}`,
    ),

  /** The order form: each entry still to buy, matched to one of the list's store's products. */
  orderDraft: (householdId: string, listId: string): Promise<StoreOrderDraft> =>
    request<StoreOrderDraft>(`${shoppingList(householdId, listId)}/order-draft`),

  /** The list's orders, newest first. */
  listOrders: (householdId: string, listId: string): Promise<StoreOrder[]> =>
    request<StoreOrder[]>(`${shoppingList(householdId, listId)}/orders`),

  /** Sends an order to the list's store; the same id sent again answers with that order. */
  placeOrder: (householdId: string, listId: string, dto: PlaceStoreOrderDto): Promise<StoreOrder> =>
    request<StoreOrder>(`${shoppingList(householdId, listId)}/orders`, {
      method: 'POST',
      body: JSON.stringify(dto),
    }),

  /**
   * The offline mirror's pull: a collection's changes after `checkpoint`, passed
   * back exactly as a previous pull returned it.
   */
  syncPull: <T>(
    householdId: string,
    collection: SyncCollection,
    checkpoint: SyncCheckpoint | undefined,
    limit: number,
  ): Promise<SyncPullPayload<T>> => {
    const query = new URLSearchParams({ limit: String(limit) });
    if (checkpoint !== undefined) {
      query.set('updatedAt', checkpoint.updatedAt);
      query.set('id', checkpoint.id);
    }
    // Items with their units. A server from before them refuses the parameter,
    // so this mirror waits for one that has them rather than hold items without.
    // And with their ingredient, likewise.
    if (collection === SYNC_COLLECTION.Items) {
      query.set('subItems', 'true');
      query.set('ingredients', 'true');
    }
    return request<SyncPullPayload<T>>(`${household(householdId)}/sync/${collection}?${query}`);
  },

  /** The offline mirror's push: local changes to items or entries, oldest first. */
  syncPush: <T>(
    householdId: string,
    collection: SyncPushCollection,
    rows: readonly SyncPushRow<T>[],
  ): Promise<SyncPushResult<T>> =>
    request<SyncPushResult<T>>(`${household(householdId)}/sync/${collection}/push`, {
      method: 'POST',
      body: JSON.stringify({ rows }),
    }),

  /**
   * Adds a file's storage spaces, items and units to the household. A 400 or 413
   * names what was wrong with the file in its `code`.
   */
  importFile: (householdId: string, source: ImportSource, file: File): Promise<ImportSummary> => {
    const body = new FormData();
    body.append(IMPORT_FILE_FIELD, file);
    return request<ImportSummary>(`${household(householdId)}/import/${source}`, {
      method: 'POST',
      body,
    });
  },

  /** The household's own recipes and every recommendation, in the caller's language where translated. */
  listRecipes: (householdId: string): Promise<RecipeSummary[]> =>
    request<RecipeSummary[]>(`${household(householdId)}/recipes`),

  getRecipe: (householdId: string, recipeId: string): Promise<Recipe> =>
    request<Recipe>(`${household(householdId)}/recipes/${encodeURIComponent(recipeId)}`),

  /**
   * Keeps the recipe a page marks up. A page imported before answers with that
   * copy. A 400 or 409 names its reason in `code` (`RECIPE_IMPORT_ERROR`).
   */
  importRecipe: (householdId: string, dto: ImportRecipeDto): Promise<Recipe> =>
    request<Recipe>(`${household(householdId)}/recipes/import`, {
      method: 'POST',
      body: JSON.stringify(dto),
    }),

  /** The household's own recipe only: 409 for a recommendation. */
  removeRecipe: (householdId: string, recipeId: string): Promise<void> =>
    request<void>(`${household(householdId)}/recipes/${encodeURIComponent(recipeId)}`, {
      method: 'DELETE',
    }),

  /** Saves a recommendation to the household's favourites, or takes it out. */
  setRecipeFavourite: (householdId: string, recipeId: string, favourite: boolean): Promise<void> =>
    request<void>(`${household(householdId)}/recipes/${encodeURIComponent(recipeId)}/favourite`, {
      method: favourite ? 'PUT' : 'DELETE',
    }),

  /** Tags the household's food and drink that names no ingredient, by their names. */
  tagItemIngredients: (householdId: string): Promise<ItemIngredientsResult> =>
    request<ItemIngredientsResult>(`${household(householdId)}/items/ingredients`, {
      method: 'POST',
    }),

  /** What the household always has, named in the caller's language. */
  listStaples: (householdId: string): Promise<Ingredient[]> =>
    request<Ingredient[]>(`${household(householdId)}/cooking/staples`),

  setStaple: (householdId: string, ingredientId: string, staple: boolean): Promise<void> =>
    request<void>(`${household(householdId)}/cooking/staples/${encodeURIComponent(ingredientId)}`, {
      method: staple ? 'PUT' : 'DELETE',
    }),

  /** Untagged items on the shelves that may be the ingredient, best first. */
  ingredientCandidates: (
    householdId: string,
    ingredientId: string,
  ): Promise<IngredientItemSuggestion[]> =>
    request<IngredientItemSuggestion[]>(
      `${household(householdId)}/cooking/candidates?${new URLSearchParams({ ingredientId })}`,
    ),

  /** Missing ingredients onto a shopping list: `listId`, else the first in use. */
  buyIngredients: (householdId: string, dto: RecipeShoppingDto): Promise<RecipeShoppingResult> =>
    request<RecipeShoppingResult>(`${household(householdId)}/cooking/shopping`, {
      method: 'POST',
      body: JSON.stringify(dto),
    }),

  /** What "Cooked" would take off the shelves, for `servings`. */
  previewCook: (householdId: string, recipeId: string, dto: CookPreviewDto): Promise<CookPreview> =>
    request<CookPreview>(
      `${household(householdId)}/recipes/${encodeURIComponent(recipeId)}/cook/preview`,
      { method: 'POST', body: JSON.stringify(dto) },
    ),

  /** Takes the kept lines off the shelves, once per `key`. A 409 names why in `code` (`COOK_ERROR`). */
  cookRecipe: (householdId: string, recipeId: string, dto: CookRecipeDto): Promise<CookResult> =>
    request<CookResult>(`${household(householdId)}/recipes/${encodeURIComponent(recipeId)}/cook`, {
      method: 'POST',
      body: JSON.stringify(dto),
    }),

  undoCook: (householdId: string, cookId: string): Promise<CookUndoResult> =>
    request<CookUndoResult>(
      `${household(householdId)}/cooking/cooks/${encodeURIComponent(cookId)}/undo`,
      { method: 'POST' },
    ),

  /** The household's backup: an .xlsx of its storage spaces, items and units. */
  exportBackup: (householdId: string): Promise<Blob> =>
    authorized((token) => receive(`${household(householdId)}/export`, {}, token)),

  /** An assistant's pending request for access, for the consent page. 404 once answered or expired. */
  oauthRequest: (id: string): Promise<OAuthConsentRequest> =>
    request<OAuthConsentRequest>(`/oauth/requests/${encodeURIComponent(id)}`),

  /** The user's answer: where to send the browser, back to the assistant. */
  answerOAuthRequest: (id: string, allow: boolean): Promise<OAuthRedirect> =>
    request<OAuthRedirect>(
      `/oauth/requests/${encodeURIComponent(id)}/${allow ? 'approve' : 'deny'}`,
      { method: 'POST' },
    ),

  /** The MCP address, and the assistants connected to the account. */
  connections: (): Promise<OAuthConnections> => request<OAuthConnections>('/me/connections'),

  /** Ends a connection: every token it was given stops working. */
  disconnect: (id: string): Promise<void> =>
    request<void>(`/me/connections/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  /** Whether the server sends push notifications, and the key a browser subscribes with. */
  pushStatus: (): Promise<PushStatus> => request<PushStatus>('/push'),

  /** The browsers the account registered for notifications. */
  pushDevices: (): Promise<PushDevice[]> => request<PushDevice[]>('/push/devices'),

  /** This browser registered, or its topics replaced. */
  registerPushDevice: (dto: RegisterPushDeviceDto): Promise<PushDevice> =>
    request<PushDevice>('/push/devices', { method: 'PUT', body: JSON.stringify(dto) }),

  removePushDevice: (id: string): Promise<void> =>
    request<void>(`/push/devices/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  /** A test notification to this session's browsers. */
  testPush: (): Promise<PushTestResult> =>
    request<PushTestResult>('/push/test', { method: 'POST' }),

  /** Whether the server has the text assistant. */
  assistantStatus: (): Promise<AssistantStatus> => request<AssistantStatus>('/assistant'),

  /** The changes a text describes, proposed for the user to confirm. Writes nothing. */
  interpretText: (householdId: string, text: string): Promise<AssistantInterpretation> =>
    request<AssistantInterpretation>(`${household(householdId)}/assistant/interpret`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  /** The proposals the user kept, applied all or nothing. */
  applyAssistantActions: (
    householdId: string,
    actions: readonly AssistantAction[],
  ): Promise<AssistantApplyResult> =>
    request<AssistantApplyResult>(`${household(householdId)}/assistant/apply`, {
      method: 'POST',
      body: JSON.stringify({ actions }),
    }),
};

export type PantryApi = typeof pantryApi;

/** The routes that hand out a session, and so need none. Refreshing and signing out live in `session.ts`. */
export const authApi = {
  signIn: (dto: SignInDto): Promise<AuthSession> =>
    send<AuthSession>('/auth/sign-in', { method: 'POST', body: JSON.stringify(dto) }),

  signUp: (dto: SignUpDto): Promise<AuthSession> =>
    send<AuthSession>('/auth/sign-up', { method: 'POST', body: JSON.stringify(dto) }),

  /** 404 unless the backend runs with `DEV_AUTH=true`. */
  devSignIn: (dto: DevSignInDto): Promise<AuthSession> =>
    send<AuthSession>('/auth/dev-sign-in', { method: 'POST', body: JSON.stringify(dto) }),
};

export type AuthApi = typeof authApi;
