import { formatList, formatNumber, plural, type PluralForms } from '../format';
import type { Messages } from '../messages';

/*
 * German. Every key of the English catalog, checked by `satisfies Messages`.
 * Plurals take `one` (1) and `other`, as `Intl.PluralRules('de')` picks them.
 *
 * Instructions use the infinitive ("Namen eingeben.") rather than addressing
 * the user, and typed names are quoted „like this“.
 */

function expiryDescription(days: number): string {
  if (days < 0) {
    return plural(-days, { one: 'Seit # Tag abgelaufen', other: 'Seit # Tagen abgelaufen' });
  }
  if (days === 0) return 'Läuft heute ab';
  return plural(days, { one: 'Läuft in # Tag ab', other: 'Läuft in # Tagen ab' });
}

const COUNT_NOUNS = new Map<string, PluralForms>([
  ['pcs', { other: 'Stk.' }],
  ['bag', { other: 'Beutel' }],
  ['blister', { other: 'Blister' }],
  ['bottle', { one: 'Flasche', other: 'Flaschen' }],
  ['box', { one: 'Schachtel', other: 'Schachteln' }],
  ['can', { one: 'Dose', other: 'Dosen' }],
  ['jar', { one: 'Glas', other: 'Gläser' }],
  ['pack', { one: 'Packung', other: 'Packungen' }],
  ['pill', { one: 'Tablette', other: 'Tabletten' }],
  ['tube', { one: 'Tube', other: 'Tuben' }],
]);

const CATEGORY_NAMES = new Map<string, string>([
  ['produce', 'Obst und Gemüse'],
  ['dairy', 'Milchprodukte'],
  ['meat', 'Fleisch'],
  ['fish', 'Fisch'],
  ['grains', 'Getreide und Backwaren'],
  ['canned', 'Konserven'],
  ['frozen', 'Tiefkühlkost'],
  ['spices', 'Gewürze'],
  ['beverages', 'Getränke'],
  ['medicine', 'Medikamente'],
  ['personal-care', 'Körperpflege'],
  ['cleaning', 'Reinigungsmittel'],
  ['other', 'Sonstiges'],
]);

export const de = {
  app: {
    name: 'Pantry Pal',
  },

  nav: {
    label: 'Hauptmenü',
    storage: 'Vorrat',
    shopping: 'Einkauf',
    recipes: 'Rezepte',
    profile: 'Profil',
  },

  common: {
    cancel: 'Abbrechen',
    back: 'Zurück',
    close: 'Schließen',
    retry: 'Erneut versuchen',
    loading: 'Wird geladen…',
    comingSoon: 'Demnächst',
  },

  connection: {
    idle: 'Nicht verbunden',
    connecting: 'Verbindung wird hergestellt…',
    online: 'Live',
    offline: 'Offline',
  },

  household: {
    defaultName: 'Zuhause',
  },

  errors: {
    loadFailed: 'Der Vorrat konnte nicht geladen werden.',
    quantityNotSaved:
      'Die neue Menge konnte nicht gespeichert werden, daher wird wieder die gespeicherte angezeigt.',
    deleteFailed: (count: number) =>
      plural(count, {
        one: '# Artikel konnte nicht gelöscht werden.',
        other: '# Artikel konnten nicht gelöscht werden.',
      }),
    moveFailed: (count: number) =>
      plural(count, {
        one: '# Artikel konnte nicht verschoben werden.',
        other: '# Artikel konnten nicht verschoben werden.',
      }),
    unreachable: 'Der Server ist nicht erreichbar. Verbindung prüfen und dann erneut versuchen.',
    changeRefused: (reason: string) => `Eine Änderung konnte nicht gespeichert werden: ${reason}`,
    itemGone: 'Dieser Artikel wurde inzwischen gelöscht.',
  },

  categories: {
    name: (code: string, label: string): string => CATEGORY_NAMES.get(code) ?? label,
  },

  storage: {
    title: 'Vorrat',
    locations: 'Lagerorte',
    search: 'Artikel suchen',
    searchPlaceholder: 'Artikel suchen',
    clearSearch: 'Suche leeren',
    closeSearch: 'Suche schließen',
    moreActions: 'Weitere Aktionen',
    addItem: 'Artikel hinzufügen',
    selectAll: 'Alle auswählen',
    editLocations: 'Lagerorte bearbeiten',
    refresh: 'Aktualisieren',
    itemCount: (count: number) => plural(count, { other: '# Artikel' }),
    matchCount: (count: number) => plural(count, { other: '# Treffer' }),
    noMatches: (query: string, location: string) => `In „${location}“ passt nichts zu „${query}“.`,
    noMatchesAnywhere: (query: string) => `In keinem Lagerort passt etwas zu „${query}“.`,
    noLocations: 'Dieser Haushalt hat noch keine Lagerorte.',
    withoutIngredient: 'Ohne Zutat',
    allHaveIngredientsAnywhere: 'Alle Artikel haben eine Zutat.',
    allHaveIngredients: (location: string) => `Alles in „${location}“ hat eine Zutat.`,
    fallbackLocation: 'Sonstiges',
  },

  sort: {
    menu: 'Sortieren nach',
    current: (field: string) => `Sortiert nach: ${field}`,
    fields: {
      name: 'Name',
      expiry: 'Ablaufdatum',
      quantity: 'Menge',
      size: 'Größe',
      added: 'Zuletzt hinzugefügt',
    },
    ascending: 'Aufsteigend',
    descending: 'Absteigend',
  },

  selection: {
    toolbar: 'Ausgewählte Artikel',
    count: (count: number) => plural(count, { other: '# ausgewählt' }),
    clear: 'Auswahl aufheben',
    delete: 'Auswahl löschen',
    addToShoppingList: 'Auswahl zu einer Einkaufsliste hinzufügen',
    move: 'Auswahl an einen anderen Lagerort verschieben',
  },

  item: {
    select: (name: string) => `„${name}“ auswählen`,
    expiryBadge: (days: number) => `${formatNumber(days)}\u00A0T`,
    expiryDescription,
    amount: (quantity: number, unit: string) => `${formatNumber(quantity)}\u00A0${unit}`,
    amountWithSize: (quantity: number, unit: string, size: number, sizeUnit: string) =>
      `${formatNumber(quantity)}\u00A0${unit} ×\u00A0${formatNumber(size)}\u00A0${sizeUnit}`,
    sizeWithCount: (quantity: number, size: number, sizeUnit: string) =>
      `${formatNumber(quantity)} ×\u00A0${formatNumber(size)}\u00A0${sizeUnit}`,
    quantity: (name: string) => `Menge von „${name}“`,
    increase: (name: string) => `Menge von „${name}“ erhöhen`,
    decrease: (name: string) => `Menge von „${name}“ verringern`,
    remove: (name: string) => `„${name}“ entfernen`,
  },

  removeSheet: {
    title: (name: string) => `„${name}“ entfernen?`,
    usedIt: 'Schon verbraucht – auf die Einkaufsliste setzen',
    usedItOnList: (list: string) => `Schon verbraucht – auf „${list}“ setzen`,
    justDelete: 'Nur löschen',
  },

  addToList: {
    title: (count: number) => plural(count, { other: '# Artikel setzen auf' }),
    usedUpTitle: (name: string) => `„${name}“ setzen auf`,
    usedUpHint: 'Geht es das nächste Mal aus, landet es von selbst dort.',
    alreadyOn: 'Schon auf dieser Liste',
    someAlreadyOn: (count: number) => plural(count, { other: '# davon schon darauf' }),
    newList: 'Neue Liste',
    added: (count: number, list: string) =>
      `${plural(count, { other: '# Artikel' })} auf „${list}“ gesetzt.`,
    nothingAdded: (list: string) => `Schon auf „${list}“.`,
    usedUpAdded: (name: string, list: string) => `„${name}“ steht auf „${list}“.`,
  },

  deleteSheet: {
    title: (count: number) => plural(count, { other: '# Artikel löschen?' }),
    confirm: 'Löschen',
  },

  moveSheet: {
    title: (count: number) => plural(count, { other: '# Artikel verschieben nach' }),
  },

  locationEditor: {
    title: 'Lagerorte bearbeiten',
    name: 'Name des Lagerorts',
    newPlaceholder: 'Name des neuen Lagerorts',
    unnamed: 'Neuer Lagerort',
    add: 'Lagerort hinzufügen',
    limitReached: (max: number) => `Ein Haushalt kann bis zu ${formatNumber(max)} Lagerorte haben.`,
    remove: (name: string) => `„${name}“ löschen`,
    restore: (name: string) => `„${name}“ behalten`,
    deletedOnSave: 'Wird beim Speichern gelöscht.',
    moveItemsTo: (count: number) =>
      plural(count, { other: 'Wird beim Speichern gelöscht. # Artikel verschieben nach' }),
    nowhereToMove: (count: number) =>
      plural(count, {
        one: '# Artikel braucht einen anderen gespeicherten Lagerort.',
        other: '# Artikel brauchen einen anderen gespeicherten Lagerort.',
      }),
    nameRequired: 'Namen eingeben.',
    nameTaken: 'Ein anderer Lagerort heißt schon so.',
    fallbackHint:
      'Kann nicht umbenannt oder gelöscht werden: Artikel aus gelöschten Lagerorten landen hier.',
    save: 'Speichern',
    saving: 'Wird gespeichert…',
    saveFailed: 'Die Lagerorte konnten nicht gespeichert werden.',
    changedElsewhere:
      'Jemand anderes hat die Lagerorte während der Bearbeitung geändert. Die Änderungen stehen jetzt in der Liste: bitte prüfen und erneut speichern.',
    reorder: (name: string) => `„${name}“ umsortieren`,
    sortable: 'sortierbar',
    dragInstructions:
      'Zum Umsortieren auf dem Griff die Leertaste oder Eingabetaste drücken, mit den Pfeiltasten nach oben oder unten bewegen und zum Ablegen erneut die Leertaste oder Eingabetaste drücken. Escape bricht ab.',
    pickedUp: (name: string, position: number, total: number) =>
      `„${name}“ aufgenommen, Position ${formatNumber(position)} von ${formatNumber(total)}.`,
    movedTo: (name: string, position: number, total: number) =>
      `„${name}“ auf Position ${formatNumber(position)} von ${formatNumber(total)} verschoben.`,
    dropped: (name: string, position: number, total: number) =>
      `„${name}“ auf Position ${formatNumber(position)} von ${formatNumber(total)} abgelegt.`,
    dropCancelled: (name: string) =>
      `Umsortieren abgebrochen. „${name}“ ist wieder an seinem Platz.`,
  },

  addItem: {
    title: 'Artikel hinzufügen',
    submit: 'Hinzufügen',
    submitting: 'Wird hinzugefügt…',
  },

  units: {
    countNoun: (code: string, count: number, label: string): string => {
      const forms = COUNT_NOUNS.get(code);
      return forms === undefined ? label : plural(count, forms);
    },
    symbol: (_code: string, label: string): string => label,
    kinds: {
      mass: 'Gewicht',
      volume: 'Volumen',
      count: 'Anzahl',
    },
  },

  itemForm: {
    name: 'Name',
    namePlaceholder: 'Vollmilch',
    location: 'Lagerort',
    category: 'Kategorie',
    edible: 'Essbar',
    ingredient: 'Zutat',
    ingredientHint: 'Was es ist, für Rezepte: Suche in jeder Sprache. Namen von Open Food Facts.',
    ingredientPlaceholder: 'Zutaten suchen',
    ingredientChangePlaceholder: 'Andere suchen',
    clearIngredient: 'Zutat entfernen',
    ingredientSuggested: 'Vorschläge:',
    ingredientSearching: 'Suche…',
    ingredientOffline: 'Die Suche braucht eine Verbindung.',
    ingredientNoMatches: (query: string) => `Keine Zutat passt zu „${query}“.`,
    quantity: 'Menge',
    howMany: 'Wie viele',
    decreaseQuantity: 'Menge verringern',
    increaseQuantity: 'Menge erhöhen',
    unit: 'Einheit',
    sizeValue: 'Inhalt pro Stück',
    sizeHint: 'Optional: was eines enthält, z. B. 400 g.',
    sizeUnit: 'Einheit des Inhalts',
    noSizeUnit: 'Keine Einheit',
    expires: 'Ablaufdatum',
    clearExpires: 'Ablaufdatum leeren',
    opened: 'Geöffnet am',
    openedToday: 'Heute',
    clearOpened: 'Öffnungsdatum leeren',
    periodAfterOpening: 'Verbrauchen innerhalb von (Tagen nach dem Öffnen)',
    shoppingList: 'Einkaufsliste',
    shoppingListHint: 'Geht es aus, landet es von selbst auf dieser Liste.',
    noShoppingList: 'Keine',
    archivedList: (name: string) => `„${name}“ (archiviert)`,
    notes: 'Notizen',
    conflict: (fields: string) =>
      `Jemand anderes hat ${fields} während der Bearbeitung geändert. Beim Speichern bleiben die eigenen Werte erhalten.`,
  },

  fieldErrors: {
    generic: 'Diesen Wert prüfen.',
    name: 'Namen eingeben.',
    locationId: 'Lagerort auswählen.',
    category: 'Kategorie auswählen.',
    ingredientId: 'Zutat aus der Liste auswählen.',
    quantity: (min: number, max: number) =>
      `Eine ganze Zahl von ${formatNumber(min)} bis ${formatNumber(max)} eingeben.`,
    unit: 'Einheit auswählen.',
    sizeValue: (max: number, decimals: number) =>
      `Eine Zahl über 0 bis ${formatNumber(max)} mit höchstens ${formatNumber(decimals)} Nachkommastellen eingeben.`,
    sizeUnit: 'Einheit auswählen.',
    sizeUnitRequired: 'Eine Einheit für den Inhalt auswählen.',
    sizeValueRequired: 'Den Inhalt eingeben oder seine Einheit leeren.',
    date: 'Ein gültiges Datum eingeben.',
    openedInFuture: 'Das Öffnungsdatum darf nicht in der Zukunft liegen.',
    periodAfterOpeningDays: (max: number) =>
      `Eine ganze Zahl von 1 bis ${formatNumber(max)} Tagen eingeben.`,
    notes: (max: number) => `Notizen dürfen höchstens ${formatNumber(max)} Zeichen lang sein.`,
    defaultShoppingListId: 'Einkaufsliste auswählen.',
    fillPercent: 'Füllstand wählen.',
  },

  itemDetails: {
    edit: 'Bearbeiten',
    editTitle: 'Artikel bearbeiten',
    save: 'Speichern',
    saving: 'Wird gespeichert…',
    details: 'Details',
    ingredient: 'Zutat',
    quantity: 'Menge',
    expiry: 'Haltbarkeit',
    noExpiry: 'Kein Ablaufdatum',
    notes: 'Notizen',
    added: 'Hinzugefügt',
    updated: 'Zuletzt geändert',
    remove: 'Artikel entfernen',
    shopping: 'Einkauf',
    defaultList: (list: string) => `Geht es aus, landet es auf „${list}“.`,
    noDefaultList: 'Geht es aus, landet es auf keiner Liste von selbst.',
    defaultListArchived: (list: string) =>
      `Geht es aus, landet es auf keiner Liste, solange „${list}“ archiviert ist.`,
    onLists: (lists: string) => `Steht gerade auf: ${lists}.`,
    addToList: 'Auf die Einkaufsliste',
  },
  subItems: {
    group: (amount: string, state: string) => `${amount} · ${state}`,
    unopened: 'Ungeöffnet',
    opened: (date: string) => `Geöffnet am ${date}`,
    left: (percent: string) => `Noch ${percent}`,
    goodUntil: (date: string) => `Verbrauchen bis ${date}`,
    addMore: 'Weitere hinzufügen',
    openToday: (count: number) => (count === 1 ? 'Heute öffnen' : 'Heute eins öffnen'),
    howMuchLeft: 'Füllstand',
    opensToday: (full: string) => `Unter ${full} gilt es als heute geöffnet.`,
    changeDates: 'Daten ändern',
    usedUp: (count: number) => (count === 1 ? 'Verbraucht' : 'Eins verbraucht'),
    threwOut: (count: number) => (count === 1 ? 'Weggeworfen' : 'Eins weggeworfen'),
    deleteOne: (count: number) => (count === 1 ? 'Löschen' : 'Eins löschen'),
    deleteHint: 'Versehentlich hinzugefügt',
    addTitle: 'Weitere hinzufügen',
    add: 'Hinzufügen',
    changeTitle: 'Daten ändern',
    applyTo: 'Anwenden auf',
    outOf: (total: number) => `Wie viele der ${formatNumber(total)} in dieser Zeile`,
  },

  discardSheet: {
    title: 'Änderungen verwerfen?',
    discard: 'Verwerfen',
    keepEditing: 'Weiter bearbeiten',
  },

  profile: {
    title: 'Profil',
    email: 'E-Mail',
    household: 'Haushalt',
    language: 'Sprache',
    languageHint: 'Die Seite wird in der gewählten Sprache neu geladen.',
    languageFailed: 'Die Sprache konnte nicht geändert werden.',
  },

  details: {
    title: 'Angaben',
    name: 'Name',
    nameHint: 'Sichtbar für alle, mit denen ein Haushalt geteilt wird.',
    birthDate: 'Geburtsdatum',
    birthDateHint: 'Für niemanden sonst sichtbar.',
    clearBirthDate: 'Geburtsdatum löschen',
    units: 'Einheiten',
    unitSystems: {
      metric: { name: 'Metrisch', examples: 'g, kg, ml, l' },
      imperial: { name: 'Imperial', examples: 'oz, lb, fl oz, cup' },
    },
    householdName: 'Name des Haushalts',
    save: 'Änderungen speichern',
    saving: 'Wird gespeichert…',
    saved: 'Angaben gespeichert.',
    fieldErrors: {
      displayName: (max: number) =>
        `Einen Namen mit höchstens ${formatNumber(max)} Zeichen eingeben.`,
      birthDate: (fromYear: string) => `Ein Datum zwischen ${fromYear} und heute eingeben.`,
      householdName: (max: number) =>
        `Einen Namen mit höchstens ${formatNumber(max)} Zeichen eingeben.`,
    },
  },

  auth: {
    signInTitle: 'Anmelden',
    signUpTitle: 'Konto erstellen',
    step: (current: number, total: number) =>
      `Schritt ${formatNumber(current)} von ${formatNumber(total)}`,
    email: 'E-Mail',
    password: 'Passwort',
    passwordHint: (min: number) =>
      plural(min, { one: 'Mindestens # Zeichen.', other: 'Mindestens # Zeichen.' }),
    continueWithGoogle: 'Weiter mit Google',
    continueWithEmail: 'Weiter mit E-Mail',
    otherMethods: 'Andere Anmeldemöglichkeiten',
    otherSignUpMethods: 'Andere Registrierungsmöglichkeiten',
    continue: 'Weiter',
    changeEmail: 'E-Mail ändern',
    signIn: 'Anmelden',
    signingIn: 'Anmeldung läuft…',
    signUp: 'Konto erstellen',
    signingUp: 'Konto wird erstellt…',
    noAccount: 'Noch kein Konto?',
    toSignUp: 'Konto erstellen',
    haveAccount: 'Schon ein Konto?',
    toSignIn: 'Anmelden',
    signOut: 'Abmelden',
    signingOut: 'Abmeldung läuft…',
    invalidCredentials: 'E-Mail oder Passwort ist falsch.',
    emailTaken: 'Zu dieser E-Mail-Adresse gibt es bereits ein Konto.',
    tooManyAttempts: 'Zu viele Versuche. Eine Minute warten und dann erneut versuchen.',
    offline: 'Der Server ist nicht erreichbar. Verbindung prüfen und dann erneut versuchen.',
    failed: 'Etwas ist schiefgelaufen. Erneut versuchen.',
    sessionEnded: 'Die Sitzung ist beendet. Zum Fortfahren erneut anmelden.',
    fieldErrors: {
      email: 'E-Mail-Adresse eingeben.',
      passwordRequired: 'Passwort eingeben.',
      password: (min: number, max: number) =>
        `${formatNumber(min)} bis ${formatNumber(max)} Zeichen verwenden.`,
    },
    dev: {
      hint: 'Meldet eine beliebige E-Mail-Adresse ohne Passwort an, solange das Backend mit DEV_AUTH=true läuft.',
      submit: 'Ohne Passwort anmelden',
      unavailable: 'Das Backend läuft nicht mit DEV_AUTH=true.',
    },
  },

  welcome: {
    title: (app: string) => `Willkommen bei ${app}`,
    intro: 'Ein paar optionale Fragen. Die Antworten lassen sich später im Profil ändern.',
    storageSpaces: 'Lagerorte',
    storageSpacesHint: (fallback: string) =>
      `Nicht benötigte abwählen. „${fallback}“ bleibt immer: Dorthin kommt alles aus einem entfernten Lagerort.`,
    finish: 'Fertig',
    finishing: 'Wird gespeichert…',
    skip: 'Überspringen',
  },

  changePassword: {
    title: 'Passwort',
    current: 'Aktuelles Passwort',
    next: 'Neues Passwort',
    submit: 'Passwort ändern',
    saving: 'Wird geändert…',
    changed: 'Passwort geändert. Alle anderen Geräte wurden abgemeldet.',
    incorrect: 'Das aktuelle Passwort ist falsch.',
    sameAsCurrent: 'Ein anderes Passwort als das aktuelle wählen.',
    currentRequired: 'Aktuelles Passwort eingeben.',
  },

  shopping: {
    title: 'Einkauf',
    lists: 'Einkaufslisten',
    editLists: 'Einkaufslisten bearbeiten',
    listName: 'Name der Liste',
    defaultListName: 'Meine Einkaufsliste',
    create: 'Erstellen',
    creating: 'Wird erstellt…',
    nameRequired: (max: number) =>
      `Einen Namen mit höchstens ${formatNumber(max)} Zeichen eingeben.`,
    nameTaken: 'Eine andere Einkaufsliste hat schon diesen Namen.',
    limitReached: (max: number) =>
      `Ein Haushalt kann bis zu ${formatNumber(max)} Einkaufslisten haben.`,
    moreActions: 'Weitere Aktionen',
    refresh: 'Aktualisieren',
    share: 'Liste teilen',
    nothingToShare: 'Auf dieser Liste ist nichts mehr zu kaufen.',
    copied: 'Liste kopiert. In eine Nachricht einfügen.',
    shareFailed: 'Die Liste konnte nicht geteilt werden.',
    shareLine: (name: string, amount: string) => `• ${name} – ${amount}`,
    noLists: 'Noch keine Einkaufslisten.',
    createFirst: 'Einkaufsliste erstellen',
    emptyList: (list: string) => `Auf „${list}“ steht noch nichts.`,
    emptyHint: 'Im Vorrat Artikel auswählen oder einen öffnen und auf eine Liste setzen.',
    toBuy: (count: number) => plural(count, { other: '# zu kaufen' }),
    inCart: 'Im Einkaufswagen',
    left: (count: number) => plural(count, { other: 'noch # da' }),
    noneLeft: 'nichts mehr da',
    increase: (name: string) => `Mehr „${name}“ kaufen`,
    decrease: (name: string) => `Weniger „${name}“ kaufen`,
    remove: (name: string) => `„${name}“ von der Liste nehmen`,
    quantity: (name: string) => `Wie viel „${name}“ kaufen`,
    markBought: (count: number) => plural(count, { other: '# gekauft' }),
    markingBought: 'Wird markiert…',
    markBoughtHint:
      'Gekaufte Artikel kommen zurück an ihre Lagerorte und verschwinden von der Liste.',
    markedBought: (count: number) =>
      plural(count, {
        one: '# Artikel ist wieder im Vorrat.',
        other: '# Artikel sind wieder im Vorrat.',
      }),
    changedElsewhere:
      'Jemand hat diese Liste inzwischen geändert. Liste prüfen und dann erneut als gekauft markieren.',
  },

  shoppingListEditor: {
    title: 'Einkaufslisten bearbeiten',
    name: 'Name der Einkaufsliste',
    newPlaceholder: 'Name der neuen Liste',
    unnamed: 'Neue Liste',
    add: 'Liste hinzufügen',
    empty: 'Noch keine Einkaufslisten.',
    limitReached: (max: number) =>
      `Ein Haushalt kann bis zu ${formatNumber(max)} Einkaufslisten haben, archivierte mitgezählt.`,
    archive: (name: string) => `„${name}“ archivieren`,
    unarchive: (name: string) => `„${name}“ wiederherstellen`,
    archivedHeading: 'Archiviert',
    archivedHint: 'Ausgeblendet, und bis zur Wiederherstellung kommt nichts darauf.',
    remove: (name: string) => `„${name}“ löschen`,
    restore: (name: string) => `„${name}“ behalten`,
    deletedOnSave: (count: number) =>
      count === 0
        ? 'Wird beim Speichern gelöscht.'
        : plural(count, {
            one: 'Wird beim Speichern mit # Artikel gelöscht.',
            other: 'Wird beim Speichern mit # Artikeln gelöscht.',
          }),
    nameRequired: 'Namen eingeben.',
    nameTaken: 'Eine andere Einkaufsliste heißt schon so.',
    save: 'Speichern',
    saving: 'Wird gespeichert…',
    saveFailed: 'Die Einkaufslisten konnten nicht gespeichert werden.',
    changedElsewhere:
      'Jemand anderes hat die Einkaufslisten während der Bearbeitung geändert. Die Änderungen stehen jetzt in der Liste: bitte prüfen und erneut speichern.',
  },

  order: {
    demoStore: 'Demo-Shop',
    atbStore: 'ATB',
    chooseStore: 'Onlineshop',
    storeSheetTitle: (list: string) => `„${list}“ bestellen bei`,
    storeSheetHint:
      'Dann kann jede Person im Haushalt mit wenigen Fingertipps alles dort bestellen, was noch zu kaufen ist.',
    noStore: 'Kein Shop',
    noStoreHint: 'Für diese Liste selbst einkaufen',
    current: 'Ausgewählt',
    storeSaved: (store: string, list: string) => `„${list}“ wird jetzt bei ${store} bestellt.`,
    storeCleared: (list: string) => `„${list}“ hat jetzt keinen Shop mehr.`,
    orderFrom: (store: string) => `Bei ${store} bestellen`,
    title: (store: string) => `Bei ${store} bestellen`,
    loading: 'Alles wird im Shop gesucht…',
    offline: 'Bestellen geht nur mit Verbindung. Wieder versuchen, sobald das Gerät online ist.',
    nothingToOrder: 'Auf dieser Liste ist nichts mehr zu kaufen.',
    intro:
      'Alles, was noch zu kaufen ist, ist einem Produkt des Shops zugeordnet. Zuordnungen prüfen, beliebige austauschen und den Haken bei allem entfernen, was anderswo gekauft wird.',
    onList: (amount: string) => `${amount} auf der Liste`,
    remembered: 'Wie beim letzten Mal',
    noMatch: (store: string) => `Bei ${store} nichts gefunden.`,
    choose: 'Produkt wählen',
    change: 'Ändern',
    include: (name: string) => `„${name}“ bestellen`,
    outOfStock: 'Nicht vorrätig',
    pickAnother: 'Nicht mehr erhältlich: bitte ein anderes Produkt wählen.',
    packages: (name: string) => `Wie viele Packungen „${name}“`,
    morePackages: (name: string) => `Eine Packung „${name}“ mehr`,
    fewerPackages: (name: string) => `Eine Packung „${name}“ weniger`,
    each: (price: string) => `je ${price}`,
    comment: 'Hinweis für den Shop',
    commentHint: 'Wo die Lieferung abgestellt werden soll oder was als Ersatz infrage kommt.',
    total: 'Gesamt',
    products: (count: number) => plural(count, { one: '# Produkt', other: '# Produkte' }),
    place: (total: string) => `Für ${total} bestellen`,
    placeShort: 'Bestellen',
    placing: 'Bestellung wird gesendet…',
    nothingChosen: 'Mindestens ein Produkt zum Bestellen anhaken.',
    /** The order and the store's cart together fall short of its minimum order. */
    belowMinimum: (store: string, minimum: string, more: string) =>
      `${store} nimmt Bestellungen ab ${minimum} an, zusammen mit dem, was schon im Warenkorb bei ${store} liegt. Es fehlen noch ${more} — hier oder auf der Website von ${store} ergänzen, sonst lässt sich die Bestellung dort nicht abschließen.`,
    pickerTitle: (name: string) => `Produkt für „${name}“`,
    search: 'Im Shop suchen',
    searching: 'Suche läuft…',
    noResults: 'Nichts gefunden. Andere Wörter versuchen.',
    placed: 'Bestellung aufgegeben',
    placedNumber: (store: string, number: string) =>
      `${store} hat die Bestellung Nr.\u00A0${number} angenommen.`,
    placedCart:
      'Das Bestellte liegt jetzt im Einkaufswagen. Sobald es ankommt, auf „gekauft“ tippen, dann geht es zurück an seinen Platz.',
    viewAtStore: 'Im Shop ansehen',
    done: 'Fertig',
    lastOrder: (date: string, number: string) => `Letzte Bestellung: ${date}, Nr.\u00A0${number}`,
    lastCart: (date: string) => `Zuletzt in den Warenkorb des Shops gelegt: ${date}`,
    signIn: {
      title: (store: string) => `Bei ${store} anmelden`,
      intro: (store: string) =>
        `${store} nimmt Bestellungen ins eigene Konto dort an. Die Anmeldung läuft über die Telefonnummer: ${store} schickt einen Code per SMS, ein Passwort braucht es nicht.`,
      privacy:
        'Die Telefonnummer wird nicht gespeichert. Die Anmeldung wird verschlüsselt aufbewahrt und lässt sich jederzeit im Menü „Onlineshop“ beenden.',
      phone: 'Telefonnummer',
      phoneHint: 'Eine ukrainische Mobilnummer',
      phoneInvalid: 'Eine ukrainische Mobilnummer eingeben: +380 und neun Ziffern.',
      sendCode: 'Code senden',
      sending: 'Code wird angefordert…',
      codeSent: (phone: string) => `Eine SMS mit dem Code ist unterwegs an ${phone}.`,
      code: 'Code aus der SMS',
      codeInvalid: 'Die Ziffern aus der SMS eingeben.',
      confirm: 'Anmelden',
      confirming: 'Anmeldung läuft…',
      otherPhone: 'Andere Nummer',
    },
    account: {
      signedInAs: (label: string) => `Angemeldet als ${label}`,
      signOut: (store: string) => `Bei ${store} abmelden`,
      signedOut: (store: string) => `Bei ${store} abgemeldet.`,
    },
    inCart: {
      title: (store: string) => `Im Warenkorb bei ${store}`,
      text: (store: string) =>
        `Die Bestellung auf der Website von ${store} abschließen: Lieferung wählen und Zahlung bei Erhalt.`,
      open: (store: string) => `Warenkorb bei ${store} öffnen`,
    },
    errors: {
      accountRequired: 'Zum Bestellen erneut beim Shop anmelden.',
      wrongCode: 'Der Code hat nicht gepasst. Bitte prüfen und erneut versuchen.',
      signInExpired: 'Die Anmeldung ist abgelaufen. Einen neuen Code anfordern.',
      storeChanged:
        'Diese Liste wird jetzt bei einem anderen Shop bestellt oder bei keinem. Das Bestellformular erneut öffnen.',
      listChanged: 'Die Liste hat sich inzwischen geändert. Das Bestellformular erneut öffnen.',
      unavailable:
        'Einige Produkte sind nicht mehr erhältlich. Für die markierten bitte andere wählen.',
      rejected: (reason: string) =>
        reason === ''
          ? 'Der Shop hat die Bestellung abgelehnt.'
          : `Der Shop hat die Bestellung abgelehnt: ${reason}`,
      unreachable: 'Der Shop antwortet gerade nicht. Später erneut versuchen.',
      tooMany: 'Zu viele Anfragen an den Shop. Eine Minute warten und dann erneut versuchen.',
    },
  },

  data: {
    title: 'Daten',
    import: 'Importieren',
    importHint: 'Artikel aus einer Sicherung oder einer anderen App hinzufügen',
    export: 'Exportieren',
    exportHint: 'Lagerorte und alles darin in einer Excel-Datei sichern',
    exporting: 'Datei wird vorbereitet…',
    exported: 'In den Downloads gespeichert.',
    exportFailed: 'Der Export ist fehlgeschlagen.',
    importFrom: 'Importieren aus',
    sources: {
      'pantry-pal': {
        name: 'Pantry-Pal-Sicherung',
        hint: 'Eine mit „Exportieren“ gespeicherte Datei',
        steps: [
          'In Pantry Pal im Menü ⋮ „Daten“ öffnen und „Exportieren“ wählen.',
          'Die gespeicherte .xlsx-Datei auf dieses Gerät bringen.',
          'Sie unten auswählen.',
        ],
        note: 'Nichts wird ersetzt: Was schon da ist, bleibt, wie es ist, und seit der Sicherung gelöschte Artikel kommen zurück.',
      },
      'kitchen-pal': {
        name: 'KitchenPal',
        hint: 'Die Excel-Datei, die KitchenPal exportiert',
        steps: [
          'In KitchenPal den Vorratsbestand als Excel-Datei exportieren.',
          'Die .xlsx-Datei auf dieses Gerät bringen.',
          'Sie unten auswählen.',
        ],
        note: 'Nichts wird ersetzt: Alles kommt zum Vorhandenen hinzu, eine zweimal importierte Datei also doppelt.',
      },
    },
    chooseFile: 'Datei auswählen',
    fileHint: 'Eine Excel-Datei (.xlsx)',
    fileSize: (kilobytes: number) => `${formatNumber(kilobytes)}\u00A0KB`,
    submit: 'Importieren',
    submitting: 'Wird importiert…',
    done: 'Fertig',
    summary: {
      title: 'Importiert',
      createdItems: 'Neue Artikel',
      updatedItems: 'Aufgefüllte Artikel',
      restoredItems: 'Wiederhergestellte Artikel',
      unchangedItems: 'Schon vorhandene Artikel',
      addedUnits: 'Hinzugefügte Einheiten',
      nothingNew: 'Nichts Neues: Alles aus der Datei ist schon da.',
      newLocations: (names: readonly string[]) =>
        `${plural(names.length, { one: 'Neuer Lagerort:', other: 'Neue Lagerorte:' })} ${formatList(names.map((name) => `„${name}“`))}`,
      capped: (max: number) =>
        `Ein Artikel fasst bis zu ${formatNumber(max)} Einheiten, daher wurde Folgendes ausgelassen:`,
      cappedItem: (name: string, count: number) => `„${name}“: ${formatNumber(count)}`,
      skipped: (count: number) =>
        plural(count, { one: '# Zeile wurde ausgelassen', other: '# Zeilen wurden ausgelassen' }),
      skippedRow: (sheet: string, row: number, name: string | null, reason: string) =>
        `${sheet}, Zeile ${formatNumber(row)}${name === null ? '' : ` („${name}“)`}: ${reason}`,
      reasons: {
        'no-name': 'kein Name',
        'no-quantity': 'keine Menge',
        'nothing-left': 'nichts mehr übrig',
        'unknown-item': 'nennt einen Artikel, den die Datei nicht enthält',
        'invalid-value': 'ein Wert, der sich nicht lesen lässt',
      },
    },
    errors: {
      notAWorkbook:
        'Das ist keine Excel-Datei (.xlsx). Die von der App exportierte Datei auswählen.',
      wrongFormat: {
        'pantry-pal':
          'Das ist keine Pantry-Pal-Sicherung, oder eine neuere Version von Pantry Pal hat sie erstellt.',
        'kitchen-pal': 'Das ist kein KitchenPal-Export: Die Spalten Product und Pieces fehlen.',
      },
      tooManyRows: (max: number) =>
        `Die Datei hat mehr als ${formatNumber(max)} Zeilen, mehr als ein Import annimmt.`,
      tooLarge: (megabytes: number) =>
        `Die Datei ist zu groß: Ein Import nimmt bis zu ${formatNumber(megabytes)}\u00A0MB an.`,
    },
  },

  assistant: {
    open: 'Dem Assistenten erzählen',
    title: 'Assistent',
    intro:
      'In eigenen Worten schreiben, was verbraucht, gekauft oder eingeräumt wurde. Jede Änderung erscheint zur Prüfung, bevor etwas gespeichert wird.',
    placeholder: 'In der Küche sind noch 3 Packungen Nudeln, dazu eine halb aufgebrauchte',
    length: (used: number, max: number) => `${formatNumber(used)} / ${formatNumber(max)}`,
    interpret: 'Änderungen zeigen',
    interpreting: 'Wird gelesen …',
    offline:
      'Der Assistent braucht eine Verbindung. Der Text bleibt hier, bis wieder eine besteht.',
    editText: 'Text bearbeiten',
    preview: 'Die gewünschten Änderungen ankreuzen',
    nothingFound: 'Dieser Text sagt nicht, was sich ändern soll.',
    unresolved: 'Nicht verstanden',
    unresolvedReason: 'Das passt zu nichts im Haushalt.',
    apply: (count: number) =>
      plural(count, { one: '# Änderung übernehmen', other: '# Änderungen übernehmen' }),
    applyShort: 'Übernehmen',
    applying: 'Wird übernommen …',
    applied: (count: number) =>
      plural(count, { one: '# Änderung übernommen.', other: '# Änderungen übernommen.' }),
    someItem: 'ein Artikel',
    quoted: (text: string) => `„${text}“`,
    actions: {
      addItem: (name: string, space: string) => `„${name}“ hinzufügen → ${space}`,
      addUnits: (name: string) => `Mehr „${name}“`,
      setQuantity: (name: string, amount: string) => `„${name}“: jetzt ${amount}`,
      useUp: (name: string) => `Verbraucht: „${name}“`,
      discard: (name: string) => `Weggeworfen: „${name}“`,
      updateUnit: (name: string) => `„${name}“, ein Stück davon`,
      moveItem: (name: string, space: string) => `„${name}“ umräumen → ${space}`,
      addToList: (name: string, list: string) => `„${name}“ auf „${list}“ setzen`,
      checkEntry: (name: string) => `Im Korb: „${name}“`,
      uncheckEntry: (name: string) => `Wieder zu kaufen: „${name}“`,
      buyEntry: (name: string) => `Gekauft: „${name}“`,
      removeEntry: (name: string, list: string) => `„${name}“ von „${list}“ nehmen`,
    },
    details: {
      all: 'alles',
      some: (count: number, of: number) => `${formatNumber(count)} von ${formatNumber(of)}`,
      opened: (date: string) => `geöffnet am ${date}`,
      left: (percent: string) => `noch ${percent}`,
      expires: (date: string) => `haltbar bis ${date}`,
      newItem: 'neu',
      toBuy: (amount: string) => `${amount} kaufen`,
      restocked: (amount: string) => `${amount} zurück ins Lager`,
    },
    errors: {
      unavailable: 'Auf diesem Server gibt es keinen Assistenten.',
      tooMany: 'Zu viele Anfragen hintereinander. Eine Minute warten und erneut versuchen.',
      unreadable:
        'Der Assistent konnte diesen Text nicht lesen. Anders formulieren und erneut versuchen.',
      busy: 'Der Assistent ist gerade ausgelastet. Gleich noch einmal versuchen.',
    },
  },

  connect: {
    heading: 'Assistenten verbinden',
    title: (client: string) => `„${client}“ verbinden?`,
    access: (client: string) =>
      `„${client}“ kann dann alles in den Haushalten sehen und ändern: Lagerorte, Artikel und Einkaufslisten – im eigenen Namen.`,
    redirect: (host: string) => `Die Antwort geht an ${host}.`,
    revoke: 'Die Verbindung lässt sich jederzeit im Profil trennen.',
    allow: 'Erlauben',
    allowing: 'Wird verbunden …',
    deny: 'Ablehnen',
    leaving: 'Zurück zum Assistenten …',
    expired:
      'Diese Anfrage ist abgelaufen oder wurde schon beantwortet. Das Verbinden im Assistenten neu beginnen.',
    incomplete: 'Dieser Link ist unvollständig. Das Verbinden im Assistenten neu beginnen.',
    backToApp: 'Zurück zu Pantry Pal',
  },

  connections: {
    title: 'Verbundene Assistenten',
    intro:
      'Claude, ChatGPT oder einem anderen Assistenten erzählen, was verbraucht oder gekauft wurde – er aktualisiert die Vorräte. In seinen Einstellungen einen eigenen Connector mit dieser Adresse hinzufügen:',
    copy: 'Kopieren',
    copied: 'Kopiert',
    none: 'Noch kein Assistent verbunden.',
    since: (date: string) => `Verbunden am ${date}`,
    lastUsed: (date: string) => `zuletzt ${date}`,
    disconnect: 'Trennen',
    disconnecting: 'Wird getrennt …',
    loadFailed: 'Die verbundenen Assistenten konnten nicht geladen werden.',
  },

  notifications: {
    title: 'Benachrichtigungen',
    intro:
      'Neues aus dem Vorrat auf diesem Gerät, auch wenn die App geschlossen ist. Jedes Gerät hat eigene Schalter.',
    loadFailed: 'Die Benachrichtigungseinstellungen konnten nicht geladen werden.',
    unsupported: 'Dieser Browser kann keine Benachrichtigungen von Pantry Pal anzeigen.',
    needsInstall:
      'Auf einem iPhone oder iPad Pantry Pal zuerst zum Home-Bildschirm hinzufügen (Teilen, dann „Zum Home-Bildschirm“) und die Benachrichtigungen dort einschalten.',
    blocked:
      'Benachrichtigungen sind für diese Website blockiert. In den Website-Einstellungen des Browsers erlauben und dann hierher zurückkehren.',
    turnOn: 'Benachrichtigungen einschalten',
    turningOn: 'Wird eingeschaltet …',
    notAllowed: 'Benachrichtigungen wurden nicht erlaubt, daher hat sich nichts geändert.',
    turnOnFailed: 'Benachrichtigungen konnten nicht eingeschaltet werden. Bitte erneut versuchen.',
    saveFailed: 'Die Änderung konnte nicht gespeichert werden. Bitte erneut versuchen.',
    topicsLegend: 'Benachrichtigen bei',
    topics: {
      expiry: {
        label: 'Letzter Tag zum Verbrauchen',
        hint: (time: string) => `Um ${time}: alles, was heute abläuft.`,
      },
      'list-added': {
        label: 'Neues auf der Einkaufsliste',
        hint: 'Was ein anderes Mitglied hinzufügt oder bei ihm aufgebraucht ist.',
      },
      'list-bought': {
        label: 'Eingekauft',
        hint: 'Wenn ein anderes Mitglied Dinge von einer Liste als gekauft markiert.',
      },
      members: {
        label: 'Haushaltsmitglieder',
        hint: 'Jemand tritt dem Haushalt bei, oder Sie werden einem hinzugefügt.',
      },
    },
    sendTest: 'Test senden',
    sendingTest: 'Wird gesendet …',
    testSent: 'Gesendet. Sie sollte gleich erscheinen.',
    testFailed: 'Der Test konnte nicht gesendet werden. Bitte später erneut versuchen.',
    turnOff: 'Auf diesem Gerät ausschalten',
    turningOff: 'Wird ausgeschaltet …',
  },

  recipes: {
    title: 'Rezepte',
    tabs: 'Rezeptlisten',
    favourites: 'Favoriten',
    recommendations: 'Empfehlungen',
    cookable: 'Aus dem Vorrat',
    add: 'Per Link hinzufügen',
    loadFailed: 'Die Rezepte konnten nicht geladen werden.',
    retry: 'Erneut versuchen',
    noFavourites: 'Noch keine Lieblingsrezepte',
    noFavouritesHint:
      'Füge eines per Link von einer Rezeptseite hinzu oder speichere eine Empfehlung.',
    noRecommendations: 'Noch keine Empfehlungen',
    noCookable: 'Noch nichts, das sich aus dem Vorrat kochen lässt',
    noCookableHint:
      'Rezepte erscheinen hier, sobald Artikel sagen, was sie sind: Wähle in den Details eines Artikels eine Zutat.',
    servings: (servings: string) => `Portionen: ${servings}`,
    ingredientCount: (count: number) => plural(count, { one: '# Zutat', other: '# Zutaten' }),
    ingredients: 'Zutaten',
    inStock: (have: number, total: number) =>
      `${formatNumber(have)} von ${formatNumber(total)} im Haus`,
    haveIt: 'Im Haus',
    method: 'Zubereitung',
    cookware: 'Du brauchst',
    source: 'Originalrezept',
    writtenIn: (language: string) => `Originalsprache: ${language}`,
    save: 'Zu Favoriten',
    unsave: 'Aus Favoriten entfernen',
    remove: 'Rezept löschen',
    removeTitle: (title: string) => `„${title}“ löschen?`,
    removeConfirm: 'Löschen',
    back: 'Zurück zu den Rezepten',
    notFound: 'Dieses Rezept gibt es nicht mehr.',
    changeFailed: 'Die Änderung konnte nicht gespeichert werden. Versuche es erneut.',
    added: (title: string) => `„${title}“ zu den Favoriten hinzugefügt`,
    timeUnits: { min: 'Min.', h: 'Std.' } as Record<string, string>,
    untagged: (count: number) =>
      plural(count, {
        one: '# Lebensmittel sagt nicht, was es ist – Rezepte können es nicht mitzählen.',
        other: '# Lebensmittel sagen nicht, was sie sind – Rezepte können sie nicht mitzählen.',
      }),
    tagItems: 'Erkennen',
    tagging: 'Wird erkannt …',
    tagged: (tagged: number, left: number) =>
      left === 0
        ? `Fertig: ${formatNumber(tagged)} erkannt.`
        : `${formatNumber(tagged)} erkannt; für ${formatNumber(left)} weitere bitte in den Details eine Zutat wählen.`,
    showUntagged: 'Anzeigen',
    similar: 'Ähnliches da',
    staple: 'immer da',
    buyMissing: (count: number) => `Fehlendes kaufen (${formatNumber(count)})`,
    bought: (count: number, list: string) =>
      count === 0 ? `Schon auf „${list}“` : `Auf „${list}“ gesetzt: ${formatNumber(count)}`,
    missing: {
      open: (name: string) => `${name}: nicht da`,
      title: (name: string) => name,
      haveIt: 'Hab ich',
      haveItHint: 'Wähle das Produkt – dann zählt jedes Rezept es mit.',
      searching: 'Suche in den Vorräten …',
      noCandidates: 'Nichts in den Vorräten sieht danach aus.',
      otherItem: 'Anderes Produkt',
      addItem: 'Zu den Vorräten hinzufügen',
      addItemHint: (space: string) => `Eins, in „${space}“`,
      buy: 'Kaufen',
      buyHint: 'Auf die Einkaufsliste setzen',
      staple: 'Immer da',
      stapleHint: 'Für Salz, Pfeffer, Öl: Rezepte zählen es nie als fehlend.',
      tagged: (item: string, ingredient: string) => `„${item}“ ist jetzt ${ingredient}`,
      itemAdded: (name: string) => `„${name}“ zu den Vorräten hinzugefügt`,
      stapleAdded: (name: string) => `${name}: immer da`,
      notStaple: 'Nicht immer da',
      stapleRemoved: (name: string) => `${name} wird wieder nach den Vorräten gezählt`,
    },
    cook: {
      open: 'Gekocht',
      title: 'Was wurde verbraucht?',
      intro:
        'Angehakte Zeilen werden aus den Vorräten genommen. Das lässt sich danach rückgängig machen.',
      servings: 'Portionen',
      fewer: 'Weniger Portionen',
      more: 'Mehr Portionen',
      loading: 'Wird berechnet …',
      nothing: 'Für dieses Rezept wird nichts aus den Vorräten gebraucht.',
      apply: 'Aus den Vorräten nehmen',
      applying: 'Wird ausgebucht …',
      done: (title: string) => `Für „${title}“ aus den Vorräten genommen`,
      undo: 'Rückgängig',
      undoing: 'Wird zurückgelegt …',
      undone: 'Zurück in den Vorräten',
      undoPartly: (skipped: number) =>
        plural(skipped, {
          one: 'Zurückgelegt, außer # seitdem geänderter Einheit',
          other: 'Zurückgelegt, außer # seitdem geänderten Einheiten',
        }),
      stale: 'Die Vorräte haben sich inzwischen geändert – bitte die Liste noch einmal prüfen.',
      usedUp: (count: number, unit: string) => `−${formatNumber(count)} ${unit}`,
      left: (percent: string) => `${percent} übrig`,
      from: (item: string) => `aus „${item}“`,
      short: 'nicht genug da',
      skip: {
        staple: 'immer da',
        'not-at-home': 'nicht da',
        unknown: 'nicht erkannt',
        'no-amount': 'keine Menge',
        'no-size': 'das Produkt hat keine Größe',
        'other-measure': 'Rezept und Produkt messen es verschieden',
        negligible: 'zu wenig',
      } as Record<string, string>,
    },
    import: {
      title: 'Rezept hinzufügen',
      url: 'Link zum Rezept',
      hint: 'Eine Seite einer Rezeptwebsite. Die meisten Seiten kennzeichnen ihre Rezepte für Suchmaschinen – solche Seiten lassen sich hinzufügen.',
      submit: 'Hinzufügen',
      submitting: 'Wird hinzugefügt …',
      errors: {
        invalidUrl: 'Gib einen Link ein, der mit http:// oder https:// beginnt.',
        blockedUrl: 'Diese Adresse kann nicht geöffnet werden.',
        unreachable: 'Die Seite hat sich nicht geöffnet. Prüfe den Link oder versuche es später.',
        notAPage: 'Dieser Link führt nicht zu einer Webseite.',
        noRecipe: 'Kein Rezept gefunden: Die Seite kennzeichnet ihre Rezepte nicht.',
        tooMany: (max: number) =>
          `Ein Haushalt kann bis zu ${formatNumber(max)} Rezepte speichern.`,
      },
    },
  },
} satisfies Messages;
