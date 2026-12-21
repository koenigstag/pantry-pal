import type { ImportSkipReason, ImportSource, SupportedLocale, UnitKind } from '@pantry-pal/shared';

import { formatList, formatNumber, plural, type PluralForms } from './format';
import { LOCALE } from './locale';
import { de } from './locales/de';
import { es } from './locales/es';
import { fr } from './locales/fr';
import { frCA } from './locales/fr-CA';
import { ru } from './locales/ru';
import { uk } from './locales/uk';

function expiryDescription(days: number): string {
  if (days < 0) return plural(-days, { one: 'Expired # day ago', other: 'Expired # days ago' });
  if (days === 0) return 'Expires today';
  return plural(days, { one: 'Expires in # day', other: 'Expires in # days' });
}

/**
 * The nouns of the seeded count units, by unit code. A `Map`, not an object: the
 * codes come from the API, and `constructor` must not find `Object.prototype`.
 */
const COUNT_NOUNS = new Map<string, PluralForms>([
  ['pcs', { one: 'pc', other: 'pcs' }],
  ['bag', { one: 'bag', other: 'bags' }],
  ['blister', { one: 'blister', other: 'blisters' }],
  ['bottle', { one: 'bottle', other: 'bottles' }],
  ['box', { one: 'box', other: 'boxes' }],
  ['can', { one: 'can', other: 'cans' }],
  ['jar', { one: 'jar', other: 'jars' }],
  ['pack', { one: 'pack', other: 'packs' }],
  ['pill', { one: 'pill', other: 'pills' }],
  ['tube', { one: 'tube', other: 'tubes' }],
]);

/**
 * The names of the seeded categories, by category code — a `Map` for the same
 * reason as `COUNT_NOUNS`. A code an admin added is missing here, and shows the
 * label the API gives it.
 */
const CATEGORY_NAMES = new Map<string, string>([
  ['produce', 'Produce'],
  ['dairy', 'Dairy'],
  ['meat', 'Meat'],
  ['fish', 'Fish'],
  ['grains', 'Grains'],
  ['canned', 'Canned'],
  ['frozen', 'Frozen'],
  ['spices', 'Spices'],
  ['beverages', 'Beverages'],
  ['medicine', 'Medicine'],
  ['personal-care', 'Personal care'],
  ['cleaning', 'Cleaning'],
  ['other', 'Other'],
]);

/**
 * Every user-facing string, in English: the source catalog. `locales/*`
 * translate it, and `Messages` — this object's type — makes a string missing
 * from any of them a type error.
 *
 * Copy never lives in components. Anything that carries a value is a function,
 * built with `plural` and `formatNumber` instead of concatenation at the call
 * site, so every language can order and inflect its own sentence.
 *
 * `plural` substitutes `#` in the form it picks, so user data (a location or
 * item name) is interpolated only outside plural forms: a name containing `#`
 * would otherwise be rewritten.
 */
const en = {
  app: {
    name: 'Pantry Pal',
  },

  nav: {
    label: 'Main',
    storage: 'Storage',
    shopping: 'Shopping',
    recipes: 'Recipes',
    profile: 'Profile',
  },

  common: {
    cancel: 'Cancel',
    back: 'Back',
    close: 'Close',
    retry: 'Try again',
    loading: 'Loading…',
    comingSoon: 'Coming soon',
  },

  connection: {
    idle: 'Not connected',
    connecting: 'Connecting…',
    online: 'Live',
    offline: 'Offline',
  },

  household: {
    /** Stored as the name of a user's first household, created on their first visit. */
    defaultName: 'Home',
  },

  errors: {
    loadFailed: 'Couldn’t load your pantry.',
    quantityNotSaved: 'Couldn’t save the new quantity, so the saved one is shown again.',
    deleteFailed: (count: number) =>
      plural(count, { one: 'Couldn’t delete # item.', other: 'Couldn’t delete # items.' }),
    moveFailed: (count: number) =>
      plural(count, { one: 'Couldn’t move # item.', other: 'Couldn’t move # items.' }),
    unreachable: 'Couldn’t reach the server. Check your connection, then try again.',
    /** A change made on this device that the server refused later, with its reason. */
    changeRefused: (reason: string) => `A change couldn’t be saved: ${reason}`,
    itemGone: 'This item was deleted meanwhile.',
  },

  categories: {
    /**
     * A category's name. `label` is the API's, shown for a code this catalog
     * lacks — one an admin added — until the catalog learns its name.
     */
    name: (code: string, label: string): string => CATEGORY_NAMES.get(code) ?? label,
  },

  storage: {
    title: 'Storage',
    locations: 'Storage spaces',
    search: 'Search items',
    searchPlaceholder: 'Search items',
    clearSearch: 'Clear search',
    closeSearch: 'Close search',
    moreActions: 'More actions',
    addItem: 'Add item',
    selectAll: 'Select all',
    editLocations: 'Edit storage spaces',
    refresh: 'Refresh',
    itemCount: (count: number) => plural(count, { one: '# item', other: '# items' }),
    matchCount: (count: number) => plural(count, { one: '# match', other: '# matches' }),
    noMatches: (query: string, location: string) => `Nothing in ${location} matches “${query}”.`,
    noMatchesAnywhere: (query: string) => `Nothing in any storage space matches “${query}”.`,
    noLocations: 'This household has no storage spaces yet.',
    /** A toggle: shows only the items no ingredient has been chosen for. */
    withoutIngredient: 'No ingredient',
    allHaveIngredientsAnywhere: 'Every item says what it is.',
    allHaveIngredients: (location: string) => `Everything in ${location} has an ingredient.`,
    /** The fallback storage space: nobody can rename it, so its name is translated. */
    fallbackLocation: 'Other',
  },

  sort: {
    menu: 'Sort by',
    current: (field: string) => `Sort by ${field}`,
    fields: {
      name: 'Name',
      expiry: 'Expiry',
      quantity: 'Quantity',
      size: 'Size',
      /** Newest first; the direction arrow reverses it to oldest first. */
      added: 'Last added',
    },
    ascending: 'Ascending order',
    descending: 'Descending order',
  },

  selection: {
    toolbar: 'Selected items',
    count: (count: number) => plural(count, { one: '# selected', other: '# selected' }),
    clear: 'Clear selection',
    delete: 'Delete selected',
    addToShoppingList: 'Add selected to a shopping list',
    move: 'Move selected to another storage space',
  },

  item: {
    select: (name: string) => `Select ${name}`,
    /** The badge's short form: `5d`. */
    expiryBadge: (days: number) => `${formatNumber(days)}d`,
    expiryDescription,
    /*
     * Amounts. Non-breaking spaces keep a number with its unit and `×` with the
     * size, so a narrow card can wrap one only before the `×`.
     */
    /** `6 cans`, `5 pcs`: how many, with nothing known about what is in each. */
    amount: (quantity: number, unit: string) => `${formatNumber(quantity)}\u00A0${unit}`,
    /** `2 cans × 400 g`: how many, and what is in each. */
    amountWithSize: (quantity: number, unit: string, size: number, sizeUnit: string) =>
      `${formatNumber(quantity)}\u00A0${unit} ×\u00A0${formatNumber(size)}\u00A0${sizeUnit}`,
    /** `2 × 150 g`: plain pieces, which need no noun beside a size. */
    sizeWithCount: (quantity: number, size: number, sizeUnit: string) =>
      `${formatNumber(quantity)} ×\u00A0${formatNumber(size)}\u00A0${sizeUnit}`,
    quantity: (name: string) => `Quantity of ${name}`,
    increase: (name: string) => `Add one ${name}`,
    decrease: (name: string) => `Remove one ${name}`,
    remove: (name: string) => `Remove ${name}`,
  },

  removeSheet: {
    title: (name: string) => `Remove ${name}?`,
    /** The item has no default shopping list: a list is picked next. */
    usedIt: 'I used it already; add it to shop list',
    /** The item goes on its default shopping list by itself. */
    usedItOnList: (list: string) => `I used it already; add it to ${list}`,
    justDelete: 'I just want to delete it',
  },

  /** Picking the shopping list items go on: from a selection, an item's details, or a used-up item. */
  addToList: {
    title: (count: number) => plural(count, { one: 'Add # item to', other: 'Add # items to' }),
    /** An item just used up, whose list is remembered for next time. */
    usedUpTitle: (name: string) => `Add ${name} to`,
    usedUpHint: 'Next time it runs out, it goes there by itself.',
    alreadyOn: 'Already on this list',
    someAlreadyOn: (count: number) =>
      plural(count, { one: '# of them is on it already', other: '# of them are on it already' }),
    newList: 'New list',
    added: (count: number, list: string) =>
      `${plural(count, { one: '# item added', other: '# items added' })} to ${list}.`,
    nothingAdded: (list: string) => `Already on ${list}.`,
    usedUpAdded: (name: string, list: string) => `${name} is on ${list}.`,
  },

  deleteSheet: {
    title: (count: number) => plural(count, { one: 'Delete # item?', other: 'Delete # items?' }),
    confirm: 'Delete',
  },

  moveSheet: {
    title: (count: number) => plural(count, { one: 'Move # item to', other: 'Move # items to' }),
  },

  /** Locations are "storage spaces" to users; code, routes and the API say "location". */
  locationEditor: {
    title: 'Edit storage spaces',
    name: 'Storage space name',
    newPlaceholder: 'New storage space name',
    /** Stands in for a new row's name until one is typed. */
    unnamed: 'New storage space',
    add: 'Add storage space',
    limitReached: (max: number) =>
      `A household can have up to ${formatNumber(max)} storage spaces.`,
    remove: (name: string) => `Delete ${name}`,
    restore: (name: string) => `Keep ${name}`,
    deletedOnSave: 'Deleted when you save.',
    moveItemsTo: (count: number) =>
      plural(count, {
        one: 'Deleted when you save. Move its # item to',
        other: 'Deleted when you save. Move its # items to',
      }),
    nowhereToMove: (count: number) =>
      plural(count, {
        one: 'Its # item needs another saved storage space to move to.',
        other: 'Its # items need another saved storage space to move to.',
      }),
    nameRequired: 'Enter a name.',
    nameTaken: 'Another storage space already has this name.',
    /** Under the fallback location ("Other"), whose name is read-only and which has no delete button. */
    fallbackHint: 'Can’t be renamed or deleted: items from deleted storage spaces move here.',
    save: 'Save',
    saving: 'Saving…',
    saveFailed: 'Couldn’t save the storage spaces.',
    changedElsewhere:
      'Someone else changed the storage spaces while you were editing. Their changes are in the list now: check it and save again.',
    reorder: (name: string) => `Reorder ${name}`,
    /** Announced as the handle's role, in place of "button". */
    sortable: 'sortable',
    dragInstructions:
      'To reorder a storage space, press Space or Enter on its handle, move it with the up and down arrow keys, then press Space or Enter again to drop it. Press Escape to cancel.',
    pickedUp: (name: string, position: number, total: number) =>
      `Picked up ${name}, at position ${formatNumber(position)} of ${formatNumber(total)}.`,
    movedTo: (name: string, position: number, total: number) =>
      `${name} moved to position ${formatNumber(position)} of ${formatNumber(total)}.`,
    dropped: (name: string, position: number, total: number) =>
      `${name} dropped at position ${formatNumber(position)} of ${formatNumber(total)}.`,
    dropCancelled: (name: string) => `Reordering cancelled. ${name} is back where it was.`,
  },

  addItem: {
    title: 'Add item',
    /** In the header bar, beside the "Add item" title. */
    submit: 'Add',
    submitting: 'Adding…',
  },

  /** Field labels shared by the add and edit forms. */
  units: {
    /**
     * A count unit as it reads after `count`: `bottles` after 2, `bottle` after 1.
     * `label` is the API's, shown for a code this catalog lacks — one an admin
     * added — until the catalog learns its noun.
     */
    countNoun: (code: string, count: number, label: string): string => {
      const forms = COUNT_NOUNS.get(code);
      return forms === undefined ? label : plural(count, forms);
    },
    /** A mass or volume unit's symbol. English shows the API's label, `fl oz` for `fl_oz_us`. */
    symbol: (_code: string, label: string): string => label,
    /** Group labels in the size unit picker. */
    kinds: {
      mass: 'Weight',
      volume: 'Volume',
      count: 'Count',
    } satisfies Record<UnitKind, string>,
  },

  itemForm: {
    name: 'Name',
    namePlaceholder: 'Whole milk',
    location: 'Storage space',
    category: 'Category',
    edible: 'Edible',
    ingredient: 'Ingredient',
    ingredientHint: 'What it is, for recipes: search in any language. Names from Open Food Facts.',
    ingredientPlaceholder: 'Search ingredients',
    ingredientChangePlaceholder: 'Search for another',
    clearIngredient: 'Remove ingredient',
    ingredientSuggested: 'Suggested:',
    ingredientSearching: 'Searching…',
    ingredientOffline: 'Searching needs a connection.',
    ingredientNoMatches: (query: string) => `No ingredient matches “${query}”.`,
    quantity: 'Quantity',
    howMany: 'How many',
    decreaseQuantity: 'Decrease quantity',
    increaseQuantity: 'Increase quantity',
    unit: 'Unit',
    sizeValue: 'Each contains',
    sizeHint: 'Optional: what one holds, like 400 g.',
    /** The accessible name of the unit picker beside "Each contains". */
    sizeUnit: 'Unit of what each contains',
    noSizeUnit: 'No unit',
    expires: 'Expiry date',
    clearExpires: 'Clear expiry date',
    opened: 'Opened on',
    openedToday: 'Today',
    clearOpened: 'Clear opened date',
    periodAfterOpening: 'Use within (days after opening)',
    shoppingList: 'Shopping list',
    shoppingListHint: 'When it runs out, it goes on this list by itself.',
    noShoppingList: 'None',
    /** The item's default list in the picker, when it is archived. */
    archivedList: (name: string) => `${name} (archived)`,
    notes: 'Notes',
    /** `fields` is a formatted list of the labels above. */
    conflict: (fields: string) =>
      `Someone else changed ${fields} while you were editing. Saving keeps your values.`,
  },

  /**
   * One message per field, stating what it accepts, whichever of its rules the
   * value broke: the shared DTOs' own class-validator English is neither
   * friendly nor translatable.
   */
  fieldErrors: {
    generic: 'Check this value.',
    name: 'Enter a name.',
    locationId: 'Choose a storage space.',
    category: 'Choose a category.',
    ingredientId: 'Choose an ingredient from the list.',
    quantity: (min: number, max: number) =>
      `Enter a whole number from ${formatNumber(min)} to ${formatNumber(max)}.`,
    unit: 'Choose a unit.',
    sizeValue: (max: number, decimals: number) =>
      `Enter a number above 0, up to ${formatNumber(max)}, with at most ${formatNumber(decimals)} decimals.`,
    sizeUnit: 'Choose a unit.',
    sizeUnitRequired: 'Choose a unit for the size.',
    sizeValueRequired: 'Enter the size, or clear its unit.',
    date: 'Enter a valid date.',
    openedInFuture: 'The opened date can’t be in the future.',
    periodAfterOpeningDays: (max: number) =>
      `Enter a whole number of days from 1 to ${formatNumber(max)}.`,
    notes: (max: number) => `Keep notes to ${formatNumber(max)} characters.`,
    defaultShoppingListId: 'Choose a shopping list.',
    fillPercent: 'Choose how much is left.',
  },

  itemDetails: {
    edit: 'Edit',
    editTitle: 'Edit item',
    save: 'Save',
    saving: 'Saving…',
    details: 'Details',
    ingredient: 'Ingredient',
    quantity: 'Quantity',
    expiry: 'Expiry',
    noExpiry: 'No expiry date',
    notes: 'Notes',
    added: 'Added',
    updated: 'Last updated',
    remove: 'Remove item',
    shopping: 'Shopping',
    /** Where the item goes by itself when it runs out. */
    defaultList: (list: string) => `When it runs out, it goes on ${list}.`,
    noDefaultList: 'When it runs out, it goes on no list by itself.',
    defaultListArchived: (list: string) =>
      `When it runs out, it goes on no list while ${list} is archived.`,
    /** `lists` is a formatted list of names. */
    onLists: (lists: string) => `On ${lists} now.`,
    addToList: 'Add to shopping list',
  },
  subItems: {
    /** A row of units in one state: how many, and that state. */
    group: (amount: string, state: string) => `${amount} · ${state}`,
    unopened: 'Unopened',
    opened: (date: string) => `Opened ${date}`,
    /** `percent` comes formatted: `60%`. */
    left: (percent: string) => `${percent} left`,
    goodUntil: (date: string) => `Use by ${date}`,
    addMore: 'Add more',
    /*
     * What a row's sheet offers. `count` is how many the row holds: an action
     * takes one of them, and a row of one is "it".
     */
    openToday: (count: number): string => (count === 1 ? 'Open it today' : 'Open one today'),
    howMuchLeft: 'How much is left',
    /** Under the fill slider of an unopened unit. `full` comes formatted: `100%`. */
    opensToday: (full: string) => `Below ${full}, it counts as opened today.`,
    changeDates: 'Change dates',
    usedUp: (count: number): string => (count === 1 ? 'I used it up' : 'I used one up'),
    threwOut: (count: number): string => (count === 1 ? 'I threw it out' : 'I threw one out'),
    deleteOne: (count: number): string => (count === 1 ? 'Delete it' : 'Delete one'),
    deleteHint: 'Added by mistake',
    /* Adding units, and changing a row's dates. */
    addTitle: 'Add more',
    add: 'Add',
    changeTitle: 'Change dates',
    /** How many of a row's units new dates go to: the first ones, and the rest keep theirs. */
    applyTo: 'Apply to',
    outOf: (total: number) => `How many of the ${formatNumber(total)} in this row`,
  },

  discardSheet: {
    title: 'Discard your changes?',
    discard: 'Discard',
    keepEditing: 'Keep editing',
  },

  profile: {
    title: 'Profile',
    email: 'Email',
    household: 'Household',
    language: 'Language',
    languageHint: 'The page reloads in the language you pick.',
    languageFailed: 'Couldn’t change the language.',
  },

  /** The account's details: asked when signing up, changed on the Profile page. */
  details: {
    title: 'Details',
    name: 'Name',
    nameHint: 'The people you share a household with see it.',
    birthDate: 'Date of birth',
    birthDateHint: 'Only you can see it.',
    clearBirthDate: 'Clear the date of birth',
    units: 'Units',
    unitSystems: {
      metric: { name: 'Metric', examples: 'g, kg, ml, l' },
      imperial: { name: 'Imperial', examples: 'oz, lb, fl oz, cup' },
    },
    householdName: 'Household name',
    save: 'Save changes',
    saving: 'Saving…',
    saved: 'Details saved.',
    fieldErrors: {
      displayName: (max: number) => `Enter a name of up to ${formatNumber(max)} characters.`,
      /** The year as written, never grouped like a number. */
      birthDate: (fromYear: string) => `Enter a date from ${fromYear} to today.`,
      householdName: (max: number) => `Enter a name of up to ${formatNumber(max)} characters.`,
    },
  },

  auth: {
    signInTitle: 'Sign in',
    signUpTitle: 'Create an account',
    step: (current: number, total: number) =>
      `Step ${formatNumber(current)} of ${formatNumber(total)}`,
    email: 'Email',
    password: 'Password',
    passwordHint: (min: number) =>
      plural(min, { one: 'At least # character.', other: 'At least # characters.' }),
    continueWithGoogle: 'Continue with Google',
    continueWithEmail: 'Continue with email',
    otherMethods: 'Other ways to sign in',
    otherSignUpMethods: 'Other ways to sign up',
    continue: 'Continue',
    changeEmail: 'Change email',
    signIn: 'Sign in',
    signingIn: 'Signing in…',
    signUp: 'Create account',
    signingUp: 'Creating account…',
    noAccount: 'No account yet?',
    toSignUp: 'Create one',
    haveAccount: 'Already have an account?',
    toSignIn: 'Sign in',
    signOut: 'Sign out',
    signingOut: 'Signing out…',
    invalidCredentials: 'Incorrect email or password.',
    emailTaken: 'An account with this email already exists.',
    tooManyAttempts: 'Too many attempts. Wait a minute, then try again.',
    offline: 'Couldn’t reach the server. Check your connection, then try again.',
    failed: 'Something went wrong. Try again.',
    sessionEnded: 'Your session has ended. Sign in again to continue.',
    fieldErrors: {
      email: 'Enter an email address.',
      passwordRequired: 'Enter your password.',
      password: (min: number, max: number) =>
        `Use ${formatNumber(min)} to ${formatNumber(max)} characters.`,
    },
    dev: {
      hint: 'Signs in as any email, without a password, while the backend runs with DEV_AUTH=true.',
      submit: 'Sign in without a password',
      unavailable: 'The backend isn’t running with DEV_AUTH=true.',
    },
  },

  /** Sign-up's last step: optional questions, once the account exists. */
  welcome: {
    title: (app: string) => `Welcome to ${app}`,
    intro: 'A few optional questions. You can change the answers later on your Profile.',
    storageSpaces: 'Storage spaces',
    storageSpacesHint: (fallback: string) =>
      `Untick the ones you don’t need. “${fallback}” always stays: things from a removed space go there.`,
    finish: 'Finish',
    finishing: 'Saving…',
    skip: 'Skip for now',
  },

  changePassword: {
    title: 'Password',
    current: 'Current password',
    next: 'New password',
    submit: 'Change password',
    saving: 'Changing…',
    changed: 'Password changed. Your other devices were signed out.',
    incorrect: 'The current password is incorrect.',
    sameAsCurrent: 'Choose a password different from the current one.',
    currentRequired: 'Enter your current password.',
  },

  shopping: {
    title: 'Shopping',
    lists: 'Shopping lists',
    editLists: 'Edit shopping lists',
    listName: 'List name',
    /**
     * Suggested for a new list when a household has none left. A household starts
     * with one of this name, given by the server in its creator's language
     * (`DEFAULT_SHOPPING_LIST_TRANSLATIONS`), so each catalog matches it.
     */
    defaultListName: 'My shopping list',
    create: 'Create',
    creating: 'Creating…',
    nameRequired: (max: number) => `Enter a name of up to ${formatNumber(max)} characters.`,
    nameTaken: 'Another shopping list already has this name.',
    limitReached: (max: number) =>
      `A household can have up to ${formatNumber(max)} shopping lists.`,
    moreActions: 'More actions',
    refresh: 'Refresh',
    share: 'Share list',
    nothingToShare: 'Nothing left to buy on this list.',
    copied: 'List copied. Paste it into a message.',
    shareFailed: 'Couldn’t share the list.',
    /** A line of the text a list is shared as, under the list's name. */
    shareLine: (name: string, amount: string) => `• ${name} — ${amount}`,
    noLists: 'No shopping lists yet.',
    createFirst: 'Create a shopping list',
    emptyList: (list: string) => `Nothing on ${list} yet.`,
    emptyHint: 'In Storage, select items or open one, then add it to a list.',
    toBuy: (count: number) => plural(count, { one: '# to buy', other: '# to buy' }),
    inCart: 'In the cart',
    /** How many of the item are in storage now. */
    left: (count: number) => plural(count, { one: '# left', other: '# left' }),
    noneLeft: 'none left',
    increase: (name: string) => `Buy one more ${name}`,
    decrease: (name: string) => `Buy one fewer ${name}`,
    remove: (name: string) => `Take ${name} off the list`,
    quantity: (name: string) => `How many ${name} to buy`,
    /** Restocks the ticked items and takes them off the list, as the hint says. */
    markBought: (count: number) => plural(count, { other: 'Bought #' }),
    markingBought: 'Marking as bought…',
    markBoughtHint: 'Bought items go back to their storage spaces and leave the list.',
    /** The notice once the items are marked as bought. */
    markedBought: (count: number) =>
      plural(count, {
        one: '# item is back in storage.',
        other: '# items are back in storage.',
      }),
    changedElsewhere:
      'Someone changed this list meanwhile. Check it, then mark the items as bought again.',
  },

  /** Adding, renaming, archiving and deleting shopping lists, saved together. */
  shoppingListEditor: {
    title: 'Edit shopping lists',
    name: 'Shopping list name',
    newPlaceholder: 'New list name',
    /** Stands in for a new row's name until one is typed. */
    unnamed: 'New list',
    add: 'Add list',
    empty: 'No shopping lists yet.',
    limitReached: (max: number) =>
      `A household can have up to ${formatNumber(max)} shopping lists, archived ones included.`,
    archive: (name: string) => `Archive ${name}`,
    unarchive: (name: string) => `Restore ${name}`,
    archivedHeading: 'Archived',
    archivedHint: 'Hidden, and nothing is added to them until they are restored.',
    remove: (name: string) => `Delete ${name}`,
    /** Undoes a deletion not saved yet. */
    restore: (name: string) => `Keep ${name}`,
    deletedOnSave: (count: number) =>
      count === 0
        ? 'Deleted when you save.'
        : plural(count, {
            one: 'Deleted when you save, with the # item on it.',
            other: 'Deleted when you save, with the # items on it.',
          }),
    nameRequired: 'Enter a name.',
    nameTaken: 'Another shopping list already has this name.',
    save: 'Save',
    saving: 'Saving…',
    saveFailed: 'Couldn’t save the shopping lists.',
    changedElsewhere:
      'Someone else changed the shopping lists while you were editing. Their changes are in the list now: check it and save again.',
  },

  /**
   * Ordering a shopping list from an online store: binding the list to a store,
   * the order form matching each entry to one of its products, and the order.
   */
  order: {
    /** The built-in demo store, named in the page's language; every other store keeps its own name. */
    demoStore: 'Demo store',
    atbStore: 'ATB',
    /** The Shopping page's ⋮ menu item that opens the store sheet. */
    chooseStore: 'Online store',
    storeSheetTitle: (list: string) => `Order ${list} from`,
    storeSheetHint:
      'Anyone in the household can then order what is still to buy from that store, in a few taps.',
    noStore: 'No store',
    noStoreHint: 'Shop for this list yourself',
    /** Beside the store a list is ordered from now. */
    current: 'Chosen',
    storeSaved: (store: string, list: string) => `${list} is ordered from ${store} now.`,
    storeCleared: (list: string) => `${list} has no store now.`,
    /** The button beside how many are still to buy, naming the store. */
    orderFrom: (store: string) => `Order from ${store}`,
    title: (store: string) => `Order from ${store}`,
    loading: 'Finding everything at the store…',
    offline: 'Ordering needs a connection. Try again once you’re online.',
    nothingToOrder: 'Nothing left to buy on this list.',
    intro:
      'Each thing still to buy is matched to one of the store’s products. Check them, change any, and untick what you’ll get elsewhere.',
    /** How many the list says to buy, in the item's own words. */
    onList: (amount: string) => `${amount} on the list`,
    remembered: 'As last time',
    noMatch: (store: string) => `Nothing found at ${store}.`,
    choose: 'Choose a product',
    change: 'Change',
    /** The checkbox that keeps a line in the order, read by screen readers. */
    include: (name: string) => `Order ${name}`,
    outOfStock: 'Out of stock',
    pickAnother: 'No longer available: choose another product.',
    packages: (name: string) => `How many packages of ${name}`,
    morePackages: (name: string) => `One more package of ${name}`,
    fewerPackages: (name: string) => `One package fewer of ${name}`,
    each: (price: string) => `${price} each`,
    comment: 'Note for the store',
    commentHint: 'Where to leave it, or what to bring if something is missing.',
    total: 'Total',
    products: (count: number) => plural(count, { one: '# product', other: '# products' }),
    place: (total: string) => `Order for ${total}`,
    placeShort: 'Order',
    placing: 'Sending the order…',
    nothingChosen: 'Tick at least one product to order.',
    /** The order and the store's cart together fall short of its minimum order. */
    belowMinimum: (store: string, minimum: string, more: string) =>
      `${store} takes orders from ${minimum}, counting what is already in your ${store} cart. Add ${more} more, here or on ${store}'s site, or the order cannot be finished there.`,
    pickerTitle: (name: string) => `Product for ${name}`,
    search: 'Search the store',
    searching: 'Searching…',
    noResults: 'Nothing found. Try other words.',
    placed: 'Order placed',
    placedNumber: (store: string, number: string) => `${store} took your order #${number}.`,
    placedCart:
      'What you ordered is in the cart now. Once it arrives, press Bought and it goes back to storage.',
    viewAtStore: 'View it at the store',
    done: 'Done',
    lastOrder: (date: string, number: string) => `Last order: ${date}, #${number}`,
    lastCart: (date: string) => `Last put in the store's cart: ${date}`,
    signIn: {
      title: (store: string) => `Sign in to ${store}`,
      intro: (store: string) =>
        `${store} takes orders into your own account there. Sign in with your phone: ${store} texts you a code, no password needed.`,
      privacy:
        'Your phone number is not kept. The sign-in is stored encrypted, and you can sign out any time from the Online store menu.',
      phone: 'Phone number',
      phoneHint: 'A Ukrainian mobile number',
      phoneInvalid: 'Enter a Ukrainian mobile number: +380 and nine digits.',
      sendCode: 'Send the code',
      sending: 'Asking for a code…',
      codeSent: (phone: string) => `A text with a code is on its way to ${phone}.`,
      code: 'Code from the SMS',
      codeInvalid: 'Enter the digits from the SMS.',
      confirm: 'Sign in',
      confirming: 'Signing in…',
      otherPhone: 'Use another number',
    },
    account: {
      signedInAs: (label: string) => `Signed in as ${label}`,
      signOut: (store: string) => `Sign out of ${store}`,
      signedOut: (store: string) => `Signed out of ${store}.`,
    },
    inCart: {
      title: (store: string) => `In your ${store} cart`,
      text: (store: string) =>
        `Finish the order on ${store}'s site: choose the delivery, and payment on receipt.`,
      open: (store: string) => `Open the ${store} cart`,
    },
    errors: {
      accountRequired: 'Sign in to the store again to order from it.',
      wrongCode: 'That code did not work. Check it and try again.',
      signInExpired: 'The sign-in timed out. Ask for a new code.',
      storeChanged:
        'This list is ordered from another store now, or from none. Open the order form again.',
      listChanged: 'The list changed meanwhile. Open the order form again.',
      unavailable: 'Some products are no longer available. Choose others for the ones marked.',
      rejected: (reason: string) =>
        reason === '' ? 'The store declined the order.' : `The store declined the order: ${reason}`,
      unreachable: 'The store isn’t answering right now. Try again in a while.',
      tooMany: 'Too many requests to the store. Wait a minute, then try again.',
    },
  },

  /** The Data sheet, from the Storage page's ⋮ menu: a backup out, a file in. */
  data: {
    title: 'Data',
    import: 'Import',
    importHint: 'Add items from a backup, or from another app',
    export: 'Export',
    exportHint: 'Save your storage spaces and everything in them to an Excel file',
    exporting: 'Preparing the file…',
    exported: 'Saved to your downloads.',
    exportFailed: 'Couldn’t export your pantry.',
    /** Above the list of sources to import from. */
    importFrom: 'Import from',
    sources: {
      'pantry-pal': {
        name: 'Pantry Pal backup',
        hint: 'A file saved with Export',
        steps: [
          'In Pantry Pal, open Data from the ⋮ menu and choose Export.',
          'Bring the .xlsx file it saves to this device.',
          'Choose it below.',
        ],
        note: 'Nothing is replaced: what is here stays as it is, and items deleted since the backup come back.',
      },
      'kitchen-pal': {
        name: 'KitchenPal',
        hint: 'The Excel file KitchenPal exports',
        steps: [
          'In KitchenPal, export your pantry inventory as an Excel file.',
          'Bring the .xlsx file to this device.',
          'Choose it below.',
        ],
        note: 'Nothing is replaced: everything is added to what you have, so a file imported twice adds its things twice.',
      },
    } satisfies Record<ImportSource, unknown>,
    chooseFile: 'Choose a file',
    fileHint: 'An Excel file (.xlsx)',
    fileSize: (kilobytes: number) => `${formatNumber(kilobytes)}\u00A0KB`,
    submit: 'Import',
    submitting: 'Importing…',
    done: 'Done',
    summary: {
      title: 'Imported',
      createdItems: 'New items',
      updatedItems: 'Topped-up items',
      restoredItems: 'Restored items',
      unchangedItems: 'Items already here',
      addedUnits: 'Units added',
      nothingNew: 'Nothing new: everything in the file is here already.',
      newLocations: (names: readonly string[]) =>
        `${plural(names.length, { one: 'New storage space:', other: 'New storage spaces:' })} ${formatList(names.map((name) => `“${name}”`))}`,
      capped: (max: number) => `An item holds up to ${formatNumber(max)}, so these were left out:`,
      cappedItem: (name: string, count: number) => `${name}: ${formatNumber(count)}`,
      skipped: (count: number) =>
        plural(count, { one: '# row was left out', other: '# rows were left out' }),
      /** `reason` is one of `reasons`. */
      skippedRow: (sheet: string, row: number, name: string | null, reason: string) =>
        `${sheet}, row ${formatNumber(row)}${name === null ? '' : ` (“${name}”)`}: ${reason}`,
      reasons: {
        'no-name': 'no name',
        'no-quantity': 'no quantity',
        'nothing-left': 'nothing left of it',
        'unknown-item': 'names an item the file doesn’t have',
        'invalid-value': 'a value that can’t be read',
      } satisfies Record<ImportSkipReason, string>,
    },
    errors: {
      notAWorkbook: 'This isn’t an Excel file (.xlsx). Choose the file the app exported.',
      wrongFormat: {
        'pantry-pal': 'This file isn’t a Pantry Pal backup, or a newer Pantry Pal made it.',
        'kitchen-pal': 'This file isn’t a KitchenPal export: it has no Product and Pieces columns.',
      } satisfies Record<ImportSource, string>,
      tooManyRows: (max: number) =>
        `This file has more than ${formatNumber(max)} rows, more than one import takes.`,
      tooLarge: (megabytes: number) =>
        `This file is too large: an import takes up to ${formatNumber(megabytes)}\u00A0MB.`,
    },
  },

  /**
   * The text assistant's sheet, from a speech bubble in the Storage and Shopping
   * headers: what someone writes becomes changes they tick, then apply.
   */
  assistant: {
    open: 'Tell the assistant',
    title: 'Assistant',
    intro:
      'Write what you used, bought or put away, in your own words. You’ll see every change before anything is saved.',
    placeholder: 'In the kitchen I have 3 packs of pasta left, plus one half used',
    /** Under the text box: how much of the limit is used. */
    length: (used: number, max: number) => `${formatNumber(used)} / ${formatNumber(max)}`,
    interpret: 'Show changes',
    interpreting: 'Reading…',
    offline:
      'The assistant needs a connection. What you wrote stays here until you’re back online.',
    editText: 'Edit text',
    preview: 'Tick the changes to make',
    nothingFound: 'Nothing in this text says what to change.',
    unresolved: 'Not understood',
    /** When the server, not the model, turned part of the text down. */
    unresolvedReason: 'Couldn’t match this to anything in your household.',
    apply: (count: number) => plural(count, { one: 'Apply # change', other: 'Apply # changes' }),
    /** The header bar's button, where a phone has little room. */
    applyShort: 'Apply',
    applying: 'Applying…',
    applied: (count: number) =>
      plural(count, { one: '# change applied.', other: '# changes applied.' }),
    /** An item the device does not hold, which only the server knows by name. */
    someItem: 'an item',
    /** The words of the text a change or a question comes from. */
    quoted: (text: string) => `“${text}”`,
    /** The title of each preview line; names are what the household typed. */
    actions: {
      addItem: (name: string, space: string) => `Add “${name}” to ${space}`,
      addUnits: (name: string) => `More “${name}”`,
      setQuantity: (name: string, amount: string) => `“${name}”: ${amount} now`,
      useUp: (name: string) => `Used up: “${name}”`,
      discard: (name: string) => `Thrown out: “${name}”`,
      updateUnit: (name: string) => `“${name}”: one of them`,
      moveItem: (name: string, space: string) => `Move “${name}” to ${space}`,
      addToList: (name: string, list: string) => `Put “${name}” on ${list}`,
      checkEntry: (name: string) => `In the basket: “${name}”`,
      uncheckEntry: (name: string) => `Still to buy: “${name}”`,
      buyEntry: (name: string) => `Bought: “${name}”`,
      removeEntry: (name: string, list: string) => `Take “${name}” off ${list}`,
    },
    /** The line under a title: what exactly changes. */
    details: {
      all: 'all of it',
      some: (count: number, of: number) => `${formatNumber(count)} of ${formatNumber(of)}`,
      opened: (date: string) => `opened ${date}`,
      left: (percent: string) => `${percent} left`,
      expires: (date: string) => `expires ${date}`,
      newItem: 'new',
      toBuy: (amount: string) => `${amount} to buy`,
      restocked: (amount: string) => `${amount} back on the shelf`,
    },
    errors: {
      unavailable: 'The assistant isn’t available on this server.',
      tooMany: 'That’s a lot of requests in a row. Wait a minute and try again.',
      unreadable: 'The assistant couldn’t read this text. Try putting it differently.',
      busy: 'The assistant is busy. Try again in a moment.',
    },
  },

  /** Where an assistant elsewhere (claude.ai, ChatGPT) asks for access over MCP. */
  connect: {
    /** While the request loads, and when it cannot be shown. */
    heading: 'Connect an assistant',
    /** `client` is the name the assistant registered itself with. */
    title: (client: string) => `Connect “${client}”?`,
    access: (client: string) =>
      `${client} will be able to see and change everything in your households: storage spaces, items and shopping lists. It acts as you.`,
    redirect: (host: string) => `Your answer goes to ${host}.`,
    revoke: 'You can disconnect it at any time in Profile.',
    allow: 'Allow',
    allowing: 'Connecting…',
    deny: 'Deny',
    leaving: 'Returning to the assistant…',
    expired:
      'This request has expired or was answered already. Start connecting again from the assistant.',
    incomplete: 'This link is incomplete. Start connecting again from the assistant.',
    backToApp: 'Back to Pantry Pal',
  },

  /** Profile's list of the assistants connected over MCP. */
  connections: {
    title: 'Connected assistants',
    intro:
      'Tell Claude, ChatGPT or another assistant what you used or bought, and it updates your pantry. In its settings, add a custom connector with this address:',
    copy: 'Copy',
    copied: 'Copied',
    none: 'No assistant is connected yet.',
    since: (date: string) => `Connected ${date}`,
    lastUsed: (date: string) => `last used ${date}`,
    disconnect: 'Disconnect',
    disconnecting: 'Disconnecting…',
    loadFailed: 'Couldn’t load the connected assistants.',
  },

  /** Profile's push notifications, for this device. */
  notifications: {
    title: 'Notifications',
    intro:
      'Hear about the pantry on this device, even with the app closed. Each device has its own switches.',
    loadFailed: 'Couldn’t load the notification settings.',
    unsupported: 'This browser can’t show notifications from Pantry Pal.',
    needsInstall:
      'On an iPhone or iPad, add Pantry Pal to the Home Screen first (Share, then Add to Home Screen), then turn notifications on from there.',
    blocked:
      'Notifications are blocked for this site. Allow them in the browser’s site settings, then come back here.',
    turnOn: 'Turn on notifications',
    turningOn: 'Turning on…',
    notAllowed: 'Notifications weren’t allowed, so nothing changed.',
    turnOnFailed: 'Couldn’t turn notifications on. Try again.',
    saveFailed: 'Couldn’t save the change. Try again.',
    topicsLegend: 'Tell me about',
    topics: {
      expiry: {
        label: 'Last day to use something',
        hint: (time: string) => `At ${time}, what expires today.`,
      },
      'list-added': {
        label: 'Things put on a shopping list',
        hint: 'By another member, or when something they used runs out.',
      },
      'list-bought': {
        label: 'Shopping bought',
        hint: 'When another member marks things on a list as bought.',
      },
      members: {
        label: 'Household members',
        hint: 'Someone joins your household, or adds you to theirs.',
      },
    },
    sendTest: 'Send a test',
    sendingTest: 'Sending…',
    testSent: 'Sent. It should appear in a moment.',
    testFailed: 'The test couldn’t be sent. Try again later.',
    turnOff: 'Turn off on this device',
    turningOff: 'Turning off…',
  },

  recipes: {
    title: 'Recipes',
    tabs: 'Recipe lists',
    favourites: 'Favourites',
    recommendations: 'Recommendations',
    cookable: 'From what you have',
    add: 'Add from a link',
    loadFailed: 'Couldn’t load the recipes.',
    retry: 'Try again',
    noFavourites: 'No favourite recipes yet',
    noFavouritesHint: 'Add one from a recipe site’s link, or save a recommendation.',
    noRecommendations: 'No recommendations yet',
    noCookable: 'Nothing to cook from what you have yet',
    noCookableHint:
      'Recipes appear here once items say what they are: pick an ingredient in an item’s details.',
    servings: (servings: string) => `Serves ${servings}`,
    ingredientCount: (count: number) =>
      plural(count, { one: '# ingredient', other: '# ingredients' }),
    ingredients: 'Ingredients',
    inStock: (have: number, total: number) =>
      `${formatNumber(have)} of ${formatNumber(total)} at home`,
    haveIt: 'At home',
    method: 'Method',
    cookware: 'You’ll need',
    source: 'Original recipe',
    writtenIn: (language: string) => `Written in ${language}`,
    save: 'Save to favourites',
    unsave: 'Remove from favourites',
    remove: 'Delete recipe',
    removeTitle: (title: string) => `Delete “${title}”?`,
    removeConfirm: 'Delete',
    back: 'Back to recipes',
    notFound: 'This recipe isn’t here any more.',
    changeFailed: 'Couldn’t save the change. Try again.',
    added: (title: string) => `“${title}” added to favourites`,
    /** Cooklang timer units, which recipes always write in English. */
    timeUnits: { min: 'min', h: 'h' } as Record<string, string>,
    untagged: (count: number) =>
      plural(count, {
        one: '# food item doesn’t say what it is, so recipes can’t count it.',
        other: '# food items don’t say what they are, so recipes can’t count them.',
      }),
    tagItems: 'Work it out',
    tagging: 'Working it out…',
    tagged: (tagged: number, left: number) =>
      left === 0
        ? plural(tagged, {
            one: 'Done: # item now says what it is.',
            other: 'Done: # items now say what they are.',
          })
        : `${plural(tagged, { one: '# item now says what it is', other: '# items now say what they are' })}; ${plural(left, { one: 'pick an ingredient for # more in its details.', other: 'pick an ingredient for # more in their details.' })}`,
    showUntagged: 'Show them',
    similar: 'something like it at home',
    staple: 'always at home',
    buyMissing: (count: number) =>
      plural(count, { one: 'Buy what’s missing', other: 'Buy # missing' }),
    bought: (count: number, list: string) =>
      count === 0
        ? `Already on “${list}”`
        : plural(count, { one: `# thing put on “${list}”`, other: `# things put on “${list}”` }),
    missing: {
      open: (name: string) => `${name}: not at home`,
      title: (name: string) => name,
      haveIt: 'I have it',
      haveItHint: 'Pick the item it is, and every recipe will count it.',
      searching: 'Looking on the shelves…',
      noCandidates: 'Nothing on the shelves looks like it.',
      otherItem: 'Another item',
      addItem: 'Add it to the pantry',
      addItemHint: (space: string) => `One, in ${space}`,
      buy: 'Buy it',
      buyHint: 'Put it on the shopping list',
      staple: 'Always at home',
      stapleHint: 'For salt, pepper, oil: recipes never count it as missing.',
      tagged: (item: string, ingredient: string) => `“${item}” is now ${ingredient}`,
      itemAdded: (name: string) => `“${name}” added to the pantry`,
      stapleAdded: (name: string) => `${name}: always at home`,
      notStaple: 'Not always at home',
      stapleRemoved: (name: string) => `${name} is counted from the shelves again`,
    },
    cook: {
      open: 'Cooked',
      title: 'What came off the shelves?',
      intro: 'Ticked lines are taken off the shelves. You can undo it afterwards.',
      servings: 'Servings',
      fewer: 'Fewer servings',
      more: 'More servings',
      loading: 'Working it out…',
      nothing: 'Nothing from the shelves goes into this recipe.',
      apply: 'Take off the shelves',
      applying: 'Taking off…',
      done: (title: string) => `Taken off the shelves for “${title}”`,
      undo: 'Undo',
      undoing: 'Putting back…',
      undone: 'Put back on the shelves',
      undoPartly: (skipped: number) =>
        plural(skipped, {
          one: 'Put back, except # unit changed since',
          other: 'Put back, except # units changed since',
        }),
      stale: 'The shelves changed meanwhile: check the list again.',
      usedUp: (count: number, unit: string) => `−${formatNumber(count)} ${unit}`,
      left: (percent: string) => `${percent} left`,
      from: (item: string) => `from “${item}”`,
      short: 'not enough at home',
      skip: {
        staple: 'always at home',
        'not-at-home': 'not at home',
        unknown: 'not recognised',
        'no-amount': 'no amount to take',
        'no-size': 'the item has no size to measure from',
        'other-measure': 'the recipe measures it differently from the item',
        negligible: 'too little to count',
      } as Record<string, string>,
    },
    import: {
      title: 'Add a recipe',
      url: 'Link to the recipe',
      hint: 'A page of a recipe site. Most sites mark their recipes up for search engines, and those pages can be added.',
      submit: 'Add',
      submitting: 'Adding…',
      errors: {
        invalidUrl: 'Enter a link that starts with http:// or https://',
        blockedUrl: 'That address can’t be opened.',
        unreachable: 'The page didn’t open. Check the link, or try again later.',
        notAPage: 'That link isn’t a web page.',
        noRecipe: 'No recipe found there: the site doesn’t mark its recipes up.',
        tooMany: (max: number) => `A household keeps up to ${formatNumber(max)} recipes.`,
      },
    },
  },
};

/** The shape every catalog has: the English one's. */
export type Messages = typeof en;

const CATALOGS: Readonly<Record<SupportedLocale, Messages>> = {
  'en-GB': en,
  'uk-UA': uk,
  'ru-RU': ru,
  'de-DE': de,
  'fr-FR': fr,
  'fr-CA': frCA,
  'es-ES': es,
};

/** The catalog of the page's language, chosen once per page load (`LOCALE`). */
export const messages: Messages = CATALOGS[LOCALE];
