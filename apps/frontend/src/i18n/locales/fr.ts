import { formatList, formatNumber, plural, type PluralForms } from '../format';
import type { Messages } from '../messages';

/*
 * French. Every key of the English catalog, checked by `satisfies Messages`.
 * Plurals take `one` (0, 1 and fractions below 2) and `other`, as
 * `Intl.PluralRules('fr')` picks them.
 *
 * French typography: a no-break space before `:` (\u00A0) and a narrow no-break
 * space before `?` and `!` (\u202F); typed names are quoted « like this ».
 */

const q = (text: string): string => `«\u00A0${text}\u00A0»`;

function expiryDescription(days: number): string {
  if (days < 0) {
    return plural(-days, { one: 'Périmé depuis # jour', other: 'Périmé depuis # jours' });
  }
  if (days === 0) return 'Périme aujourd’hui';
  return plural(days, { one: 'Périme dans # jour', other: 'Périme dans # jours' });
}

const COUNT_NOUNS = new Map<string, PluralForms>([
  ['pcs', { one: 'pièce', other: 'pièces' }],
  ['bag', { one: 'sachet', other: 'sachets' }],
  ['blister', { one: 'plaquette', other: 'plaquettes' }],
  ['bottle', { one: 'bouteille', other: 'bouteilles' }],
  ['box', { one: 'boîte', other: 'boîtes' }],
  ['can', { one: 'conserve', other: 'conserves' }],
  ['jar', { one: 'bocal', other: 'bocaux' }],
  ['pack', { one: 'paquet', other: 'paquets' }],
  ['pill', { one: 'comprimé', other: 'comprimés' }],
  ['tube', { one: 'tube', other: 'tubes' }],
]);

const CATEGORY_NAMES = new Map<string, string>([
  ['produce', 'Fruits et légumes'],
  ['dairy', 'Produits laitiers'],
  ['meat', 'Viande'],
  ['fish', 'Poisson'],
  ['grains', 'Céréales et féculents'],
  ['canned', 'Conserves'],
  ['frozen', 'Surgelés'],
  ['spices', 'Épices'],
  ['beverages', 'Boissons'],
  ['medicine', 'Médicaments'],
  ['personal-care', 'Hygiène'],
  ['cleaning', 'Entretien'],
  ['other', 'Autre'],
]);

const articles = (count: number, before: string, after = ''): string =>
  plural(count, { one: `${before}# article${after}`, other: `${before}# articles${after}` });

export const fr = {
  app: {
    name: 'Pantry Pal',
  },

  nav: {
    label: 'Menu principal',
    storage: 'Réserves',
    shopping: 'Courses',
    recipes: 'Recettes',
    profile: 'Profil',
  },

  common: {
    cancel: 'Annuler',
    back: 'Retour',
    close: 'Fermer',
    retry: 'Réessayer',
    loading: 'Chargement…',
    comingSoon: 'Bientôt disponible',
  },

  connection: {
    idle: 'Non connecté',
    connecting: 'Connexion…',
    online: 'En direct',
    offline: 'Hors ligne',
  },

  household: {
    defaultName: 'Maison',
  },

  errors: {
    loadFailed: 'Impossible de charger vos réserves.',
    quantityNotSaved:
      'Impossible d’enregistrer la nouvelle quantité\u00A0: la quantité enregistrée est de nouveau affichée.',
    deleteFailed: (count: number) => articles(count, 'Impossible de supprimer ', '.'),
    moveFailed: (count: number) => articles(count, 'Impossible de déplacer ', '.'),
    unreachable: 'Impossible de joindre le serveur. Vérifiez votre connexion, puis réessayez.',
    changeRefused: (reason: string) => `Impossible d’enregistrer une modification\u00A0: ${reason}`,
    itemGone: 'Cet article a été supprimé entre-temps.',
  },

  categories: {
    name: (code: string, label: string): string => CATEGORY_NAMES.get(code) ?? label,
  },

  storage: {
    title: 'Réserves',
    locations: 'Emplacements',
    search: 'Rechercher des articles',
    searchPlaceholder: 'Rechercher des articles',
    clearSearch: 'Effacer la recherche',
    closeSearch: 'Fermer la recherche',
    moreActions: 'Plus d’actions',
    addItem: 'Ajouter un article',
    selectAll: 'Tout sélectionner',
    editLocations: 'Modifier les emplacements',
    refresh: 'Actualiser',
    itemCount: (count: number) => articles(count, ''),
    matchCount: (count: number) => plural(count, { one: '# résultat', other: '# résultats' }),
    noMatches: (query: string, location: string) =>
      `Rien dans ${q(location)} ne correspond à ${q(query)}.`,
    noMatchesAnywhere: (query: string) => `Rien ne correspond à ${q(query)} dans vos emplacements.`,
    noLocations: 'Ce foyer n’a pas encore d’emplacement.',
    withoutIngredient: 'Sans ingrédient',
    allHaveIngredientsAnywhere: 'Tous les articles ont un ingrédient.',
    allHaveIngredients: (location: string) => `Tout dans ${q(location)} a un ingrédient.`,
    fallbackLocation: 'Autre',
  },

  sort: {
    menu: 'Trier par',
    current: (field: string) => `Tri\u00A0: ${field}`,
    fields: {
      name: 'Nom',
      expiry: 'Date de péremption',
      quantity: 'Quantité',
      size: 'Taille',
      added: 'Ajouts récents',
    },
    ascending: 'Ordre croissant',
    descending: 'Ordre décroissant',
  },

  selection: {
    toolbar: 'Articles sélectionnés',
    count: (count: number) => plural(count, { one: '# sélectionné', other: '# sélectionnés' }),
    clear: 'Effacer la sélection',
    delete: 'Supprimer la sélection',
    addToShoppingList: 'Ajouter la sélection à une liste de courses',
    move: 'Déplacer la sélection vers un autre emplacement',
  },

  item: {
    select: (name: string) => `Sélectionner ${q(name)}`,
    expiryBadge: (days: number) => `${formatNumber(days)}\u00A0j`,
    expiryDescription,
    amount: (quantity: number, unit: string) => `${formatNumber(quantity)}\u00A0${unit}`,
    amountWithSize: (quantity: number, unit: string, size: number, sizeUnit: string) =>
      `${formatNumber(quantity)}\u00A0${unit} ×\u00A0${formatNumber(size)}\u00A0${sizeUnit}`,
    sizeWithCount: (quantity: number, size: number, sizeUnit: string) =>
      `${formatNumber(quantity)} ×\u00A0${formatNumber(size)}\u00A0${sizeUnit}`,
    quantity: (name: string) => `Quantité de ${q(name)}`,
    increase: (name: string) => `Augmenter la quantité de ${q(name)}`,
    decrease: (name: string) => `Diminuer la quantité de ${q(name)}`,
    remove: (name: string) => `Retirer ${q(name)}`,
  },

  removeSheet: {
    title: (name: string) => `Retirer ${q(name)}\u202F?`,
    usedIt: 'Déjà utilisé\u00A0: l’ajouter à la liste de courses',
    usedItOnList: (list: string) => `Déjà utilisé\u00A0: l’ajouter à ${q(list)}`,
    justDelete: 'Simplement le supprimer',
  },

  addToList: {
    title: (count: number) => articles(count, 'Ajouter ', ' à'),
    usedUpTitle: (name: string) => `Ajouter ${q(name)} à`,
    usedUpHint: 'La prochaine fois qu’il viendra à manquer, il y sera ajouté tout seul.',
    alreadyOn: 'Déjà sur cette liste',
    someAlreadyOn: (count: number) => plural(count, { other: 'Dont # déjà dessus' }),
    newList: 'Nouvelle liste',
    added: (count: number, list: string) =>
      `${plural(count, { one: '# article ajouté', other: '# articles ajoutés' })} à ${q(list)}.`,
    nothingAdded: (list: string) => `Déjà sur ${q(list)}.`,
    usedUpAdded: (name: string, list: string) => `${q(name)} est sur ${q(list)}.`,
  },

  deleteSheet: {
    title: (count: number) => articles(count, 'Supprimer ', '\u202F?'),
    confirm: 'Supprimer',
  },

  moveSheet: {
    title: (count: number) => articles(count, 'Déplacer ', ' vers'),
  },

  locationEditor: {
    title: 'Modifier les emplacements',
    name: 'Nom de l’emplacement',
    newPlaceholder: 'Nom du nouvel emplacement',
    unnamed: 'Nouvel emplacement',
    add: 'Ajouter un emplacement',
    limitReached: (max: number) => `Un foyer peut avoir jusqu’à ${formatNumber(max)} emplacements.`,
    remove: (name: string) => `Supprimer ${q(name)}`,
    restore: (name: string) => `Conserver ${q(name)}`,
    deletedOnSave: 'Supprimé à l’enregistrement.',
    moveItemsTo: (count: number) =>
      plural(count, {
        one: 'Supprimé à l’enregistrement. Déplacer son article vers',
        other: 'Supprimé à l’enregistrement. Déplacer ses # articles vers',
      }),
    nowhereToMove: (count: number) =>
      plural(count, {
        one: 'Son article a besoin d’un autre emplacement enregistré.',
        other: 'Ses # articles ont besoin d’un autre emplacement enregistré.',
      }),
    nameRequired: 'Saisissez un nom.',
    nameTaken: 'Un autre emplacement porte déjà ce nom.',
    fallbackHint:
      'Ne peut être ni renommé ni supprimé\u00A0: les articles des emplacements supprimés arrivent ici.',
    save: 'Enregistrer',
    saving: 'Enregistrement…',
    saveFailed: 'Impossible d’enregistrer les emplacements.',
    changedElsewhere:
      'Quelqu’un d’autre a modifié les emplacements pendant votre modification. Ses changements figurent maintenant dans la liste\u00A0: vérifiez-la et enregistrez à nouveau.',
    reorder: (name: string) => `Réorganiser ${q(name)}`,
    sortable: 'déplaçable',
    dragInstructions:
      'Pour réorganiser un emplacement, appuyez sur Espace ou Entrée sur sa poignée, déplacez-le avec les flèches haut et bas, puis appuyez de nouveau sur Espace ou Entrée pour le déposer. Appuyez sur Échap pour annuler.',
    pickedUp: (name: string, position: number, total: number) =>
      `${q(name)} saisi, en position ${formatNumber(position)} sur ${formatNumber(total)}.`,
    movedTo: (name: string, position: number, total: number) =>
      `${q(name)} déplacé en position ${formatNumber(position)} sur ${formatNumber(total)}.`,
    dropped: (name: string, position: number, total: number) =>
      `${q(name)} déposé en position ${formatNumber(position)} sur ${formatNumber(total)}.`,
    dropCancelled: (name: string) => `Réorganisation annulée. ${q(name)} est revenu à sa place.`,
  },

  addItem: {
    title: 'Ajouter un article',
    submit: 'Ajouter',
    submitting: 'Ajout…',
  },

  units: {
    countNoun: (code: string, count: number, label: string): string => {
      const forms = COUNT_NOUNS.get(code);
      return forms === undefined ? label : plural(count, forms);
    },
    symbol: (_code: string, label: string): string => label,
    kinds: {
      mass: 'Poids',
      volume: 'Volume',
      count: 'Nombre',
    },
  },

  itemForm: {
    name: 'Nom',
    namePlaceholder: 'Lait entier',
    location: 'Emplacement',
    category: 'Catégorie',
    edible: 'Comestible',
    ingredient: 'Ingrédient',
    ingredientHint:
      'Ce que c’est, pour les recettes\u00A0: cherchez dans n’importe quelle langue. Noms issus d’Open Food Facts.',
    ingredientPlaceholder: 'Rechercher un ingrédient',
    ingredientChangePlaceholder: 'En chercher un autre',
    clearIngredient: 'Retirer l’ingrédient',
    ingredientSuggested: 'Suggestions\u00A0:',
    ingredientSearching: 'Recherche…',
    ingredientOffline: 'La recherche nécessite une connexion.',
    ingredientNoMatches: (query: string) => `Aucun ingrédient ne correspond à ${q(query)}.`,
    quantity: 'Quantité',
    howMany: 'Combien',
    decreaseQuantity: 'Diminuer la quantité',
    increaseQuantity: 'Augmenter la quantité',
    unit: 'Unité',
    sizeValue: 'Contenu de chacun',
    sizeHint: 'Facultatif\u00A0: ce que contient un exemplaire, par exemple 400 g.',
    sizeUnit: 'Unité du contenu',
    noSizeUnit: 'Aucune unité',
    expires: 'Date de péremption',
    clearExpires: 'Effacer la date de péremption',
    opened: 'Ouvert le',
    openedToday: 'Aujourd’hui',
    clearOpened: 'Effacer la date d’ouverture',
    periodAfterOpening: 'À consommer dans les (jours après ouverture)',
    shoppingList: 'Liste de courses',
    shoppingListHint: 'Quand il vient à manquer, il s’ajoute tout seul à cette liste.',
    noShoppingList: 'Aucune',
    archivedList: (name: string) => `${q(name)} (archivée)`,
    notes: 'Notes',
    conflict: (fields: string) =>
      `Quelqu’un d’autre a modifié ${fields} pendant votre modification. L’enregistrement conserve vos valeurs.`,
  },

  fieldErrors: {
    generic: 'Vérifiez cette valeur.',
    name: 'Saisissez un nom.',
    locationId: 'Choisissez un emplacement.',
    category: 'Choisissez une catégorie.',
    ingredientId: 'Choisissez un ingrédient dans la liste.',
    quantity: (min: number, max: number) =>
      `Saisissez un nombre entier de ${formatNumber(min)} à ${formatNumber(max)}.`,
    unit: 'Choisissez une unité.',
    sizeValue: (max: number, decimals: number) =>
      `Saisissez un nombre supérieur à 0, jusqu’à ${formatNumber(max)}, avec au plus ${formatNumber(decimals)} décimales.`,
    sizeUnit: 'Choisissez une unité.',
    sizeUnitRequired: 'Choisissez une unité pour le contenu.',
    sizeValueRequired: 'Saisissez le contenu ou effacez son unité.',
    date: 'Saisissez une date valide.',
    openedInFuture: 'La date d’ouverture ne peut pas être dans le futur.',
    periodAfterOpeningDays: (max: number) =>
      `Saisissez un nombre entier de jours de 1 à ${formatNumber(max)}.`,
    notes: (max: number) => `Les notes sont limitées à ${formatNumber(max)} caractères.`,
    defaultShoppingListId: 'Choisissez une liste de courses.',
    fillPercent: 'Choisissez ce qu’il en reste.',
  },

  itemDetails: {
    edit: 'Modifier',
    editTitle: 'Modifier l’article',
    save: 'Enregistrer',
    saving: 'Enregistrement…',
    details: 'Détails',
    ingredient: 'Ingrédient',
    quantity: 'Quantité',
    expiry: 'Péremption',
    noExpiry: 'Pas de date de péremption',
    notes: 'Notes',
    added: 'Ajouté le',
    updated: 'Modifié le',
    remove: 'Retirer l’article',
    shopping: 'Courses',
    defaultList: (list: string) => `Quand il viendra à manquer, il ira sur ${q(list)}.`,
    noDefaultList: 'Quand il viendra à manquer, il n’ira sur aucune liste tout seul.',
    defaultListArchived: (list: string) =>
      `Quand il viendra à manquer, il n’ira sur aucune liste tant que ${q(list)} est archivée.`,
    onLists: (lists: string) => `Actuellement sur\u00A0: ${lists}.`,
    addToList: 'Ajouter à une liste de courses',
  },
  subItems: {
    group: (amount: string, state: string) => `${amount} · ${state}`,
    unopened: 'Non ouvert',
    opened: (date: string) => `Ouvert le ${date}`,
    left: (percent: string) => `Reste ${percent}`,
    goodUntil: (date: string) => `À utiliser avant le ${date}`,
    addMore: 'En ajouter',
    openToday: (count: number) =>
      count === 1 ? 'L’ouvrir aujourd’hui' : 'En ouvrir un aujourd’hui',
    howMuchLeft: 'Ce qu’il en reste',
    opensToday: (full: string) => `En dessous de ${full}, il compte comme ouvert aujourd’hui.`,
    changeDates: 'Modifier les dates',
    usedUp: (count: number) => (count === 1 ? 'Je l’ai terminé' : 'J’en ai terminé un'),
    threwOut: (count: number) => (count === 1 ? 'Je l’ai jeté' : 'J’en ai jeté un'),
    deleteOne: (count: number) => (count === 1 ? 'Le supprimer' : 'En supprimer un'),
    deleteHint: 'Ajouté par erreur',
    addTitle: 'En ajouter',
    add: 'Ajouter',
    changeTitle: 'Modifier les dates',
    applyTo: 'Appliquer à',
    outOf: (total: number) => `Combien des ${formatNumber(total)} de cette ligne`,
  },

  discardSheet: {
    title: 'Abandonner vos modifications\u202F?',
    discard: 'Abandonner',
    keepEditing: 'Continuer la modification',
  },

  profile: {
    title: 'Profil',
    email: 'E-mail',
    household: 'Foyer',
    language: 'Langue',
    languageHint: 'La page se recharge dans la langue choisie.',
    languageFailed: 'Impossible de changer la langue.',
  },

  details: {
    title: 'Informations',
    name: 'Nom',
    nameHint: 'Visible par les personnes avec qui vous partagez un foyer.',
    birthDate: 'Date de naissance',
    birthDateHint: 'Personne d’autre ne la voit.',
    clearBirthDate: 'Effacer la date de naissance',
    units: 'Unités',
    unitSystems: {
      metric: { name: 'Métrique', examples: 'g, kg, ml, l' },
      imperial: { name: 'Impérial', examples: 'oz, lb, fl oz, cup' },
    },
    householdName: 'Nom du foyer',
    save: 'Enregistrer les modifications',
    saving: 'Enregistrement…',
    saved: 'Informations enregistrées.',
    fieldErrors: {
      displayName: (max: number) =>
        `Saisissez un nom de ${formatNumber(max)} caractères au maximum.`,
      birthDate: (fromYear: string) =>
        `Saisissez une date comprise entre ${fromYear} et aujourd’hui.`,
      householdName: (max: number) =>
        `Saisissez un nom de ${formatNumber(max)} caractères au maximum.`,
    },
  },

  auth: {
    signInTitle: 'Connexion',
    signUpTitle: 'Créer un compte',
    step: (current: number, total: number) =>
      `Étape ${formatNumber(current)} sur ${formatNumber(total)}`,
    email: 'E-mail',
    password: 'Mot de passe',
    passwordHint: (min: number) =>
      plural(min, { one: 'Au moins # caractère.', other: 'Au moins # caractères.' }),
    continueWithGoogle: 'Continuer avec Google',
    continueWithEmail: 'Continuer avec l’e-mail',
    otherMethods: 'Autres moyens de connexion',
    otherSignUpMethods: 'Autres moyens d’inscription',
    continue: 'Continuer',
    changeEmail: 'Modifier l’e-mail',
    signIn: 'Se connecter',
    signingIn: 'Connexion…',
    signUp: 'Créer le compte',
    signingUp: 'Création du compte…',
    noAccount: 'Pas encore de compte ?',
    toSignUp: 'Créez-en un',
    haveAccount: 'Vous avez déjà un compte ?',
    toSignIn: 'Connectez-vous',
    signOut: 'Se déconnecter',
    signingOut: 'Déconnexion…',
    invalidCredentials: 'E-mail ou mot de passe incorrect.',
    emailTaken: 'Un compte existe déjà avec cet e-mail.',
    tooManyAttempts: 'Trop de tentatives. Attendez une minute, puis réessayez.',
    offline: 'Impossible de joindre le serveur. Vérifiez votre connexion, puis réessayez.',
    failed: 'Une erreur s’est produite. Réessayez.',
    sessionEnded: 'Votre session a pris fin. Reconnectez-vous pour continuer.',
    fieldErrors: {
      email: 'Saisissez une adresse e-mail.',
      passwordRequired: 'Saisissez votre mot de passe.',
      password: (min: number, max: number) =>
        `Utilisez de ${formatNumber(min)} à ${formatNumber(max)} caractères.`,
    },
    dev: {
      hint: 'Connecte n’importe quelle adresse e-mail sans mot de passe, tant que le backend tourne avec DEV_AUTH=true.',
      submit: 'Se connecter sans mot de passe',
      unavailable: 'Le backend ne tourne pas avec DEV_AUTH=true.',
    },
  },

  welcome: {
    title: (app: string) => `Bienvenue dans ${app}`,
    intro:
      'Quelques questions facultatives. Vous pourrez modifier vos réponses plus tard dans votre profil.',
    storageSpaces: 'Emplacements',
    storageSpacesHint: (fallback: string) =>
      `Décochez ceux dont vous n’avez pas besoin. ${q(fallback)} reste toujours et reçoit le contenu d’un emplacement supprimé.`,
    finish: 'Terminer',
    finishing: 'Enregistrement…',
    skip: 'Passer',
  },

  changePassword: {
    title: 'Mot de passe',
    current: 'Mot de passe actuel',
    next: 'Nouveau mot de passe',
    submit: 'Changer le mot de passe',
    saving: 'Modification…',
    changed: 'Mot de passe modifié. Vos autres appareils ont été déconnectés.',
    incorrect: 'Le mot de passe actuel est incorrect.',
    sameAsCurrent: 'Choisissez un mot de passe différent de l’actuel.',
    currentRequired: 'Saisissez votre mot de passe actuel.',
  },

  shopping: {
    title: 'Courses',
    lists: 'Listes de courses',
    editLists: 'Modifier les listes de courses',
    listName: 'Nom de la liste',
    defaultListName: 'Ma liste de courses',
    create: 'Créer',
    creating: 'Création…',
    nameRequired: (max: number) => `Saisissez un nom de ${formatNumber(max)} caractères au plus.`,
    nameTaken: 'Une autre liste de courses porte déjà ce nom.',
    limitReached: (max: number) =>
      `Un foyer peut avoir jusqu’à ${formatNumber(max)} listes de courses.`,
    moreActions: 'Plus d’actions',
    refresh: 'Actualiser',
    share: 'Partager la liste',
    nothingToShare: 'Il ne reste rien à acheter sur cette liste.',
    copied: 'Liste copiée. Collez-la dans un message.',
    shareFailed: 'Impossible de partager la liste.',
    shareLine: (name: string, amount: string) => `• ${name} — ${amount}`,
    noLists: 'Aucune liste de courses pour l’instant.',
    createFirst: 'Créer une liste de courses',
    emptyList: (list: string) => `Rien sur ${q(list)} pour l’instant.`,
    emptyHint:
      'Dans Réserves, sélectionnez des articles ou ouvrez-en un, puis ajoutez-le à une liste.',
    toBuy: (count: number) => plural(count, { other: '# à acheter' }),
    inCart: 'Dans le panier',
    left: (count: number) => plural(count, { other: 'il en reste #' }),
    noneLeft: 'il n’en reste plus',
    increase: (name: string) => `Acheter plus de ${q(name)}`,
    decrease: (name: string) => `Acheter moins de ${q(name)}`,
    remove: (name: string) => `Retirer ${q(name)} de la liste`,
    quantity: (name: string) => `Quantité de ${q(name)} à acheter`,
    markBought: (count: number) => plural(count, { one: '# acheté', other: '# achetés' }),
    markingBought: 'Marquage…',
    markBoughtHint: 'Les articles achetés retournent à leur emplacement et quittent la liste.',
    markedBought: (count: number) =>
      plural(count, {
        one: '# article est de retour dans les réserves.',
        other: '# articles sont de retour dans les réserves.',
      }),
    changedElsewhere:
      'Quelqu’un a modifié cette liste entre-temps. Vérifiez-la, puis marquez à nouveau les articles comme achetés.',
  },

  shoppingListEditor: {
    title: 'Modifier les listes de courses',
    name: 'Nom de la liste de courses',
    newPlaceholder: 'Nom de la nouvelle liste',
    unnamed: 'Nouvelle liste',
    add: 'Ajouter une liste',
    empty: 'Aucune liste de courses pour l’instant.',
    limitReached: (max: number) =>
      `Un foyer peut avoir jusqu’à ${formatNumber(max)} listes de courses, archivées comprises.`,
    archive: (name: string) => `Archiver ${q(name)}`,
    unarchive: (name: string) => `Restaurer ${q(name)}`,
    archivedHeading: 'Archivées',
    archivedHint: 'Masquées, et rien n’y est ajouté tant qu’elles ne sont pas restaurées.',
    remove: (name: string) => `Supprimer ${q(name)}`,
    restore: (name: string) => `Conserver ${q(name)}`,
    deletedOnSave: (count: number) =>
      count === 0
        ? 'Supprimée à l’enregistrement.'
        : plural(count, {
            one: 'Supprimée à l’enregistrement, avec son article.',
            other: 'Supprimée à l’enregistrement, avec ses # articles.',
          }),
    nameRequired: 'Saisissez un nom.',
    nameTaken: 'Une autre liste de courses porte déjà ce nom.',
    save: 'Enregistrer',
    saving: 'Enregistrement…',
    saveFailed: 'Impossible d’enregistrer les listes de courses.',
    changedElsewhere:
      'Quelqu’un d’autre a modifié les listes de courses pendant votre modification. Ses changements figurent maintenant dans la liste\u00A0: vérifiez-la et enregistrez à nouveau.',
  },

  order: {
    demoStore: 'Magasin de démonstration',
    atbStore: 'ATB',
    chooseStore: 'Magasin en ligne',
    storeSheetTitle: (list: string) => `Commander ${q(list)} chez`,
    storeSheetHint:
      'Chaque membre du foyer pourra alors y commander en quelques gestes tout ce qui reste à acheter.',
    noStore: 'Aucun magasin',
    noStoreHint: 'Faire les achats de cette liste vous-même',
    current: 'Choisi',
    storeSaved: (store: string, list: string) => `${q(list)} se commande désormais chez ${store}.`,
    storeCleared: (list: string) => `${q(list)} n’a plus de magasin.`,
    orderFrom: (store: string) => `Commander chez ${store}`,
    title: (store: string) => `Commander chez ${store}`,
    loading: 'Recherche de tout dans le magasin…',
    offline: 'Commander nécessite une connexion. Réessayez dès que vous êtes en ligne.',
    nothingToOrder: 'Il ne reste rien à acheter sur cette liste.',
    intro:
      'Chaque article qui reste à acheter est associé à un produit du magasin. Vérifiez-les, remplacez ceux que vous voulez et décochez ce que vous achèterez ailleurs.',
    onList: (amount: string) => `${amount} sur la liste`,
    remembered: 'Comme la dernière fois',
    noMatch: (store: string) => `Rien trouvé chez ${store}.`,
    choose: 'Choisir un produit',
    change: 'Changer',
    include: (name: string) => `Commander ${q(name)}`,
    outOfStock: 'En rupture de stock',
    pickAnother: 'Plus disponible\u00A0: choisissez un autre produit.',
    packages: (name: string) => `Nombre d’emballages de ${q(name)}`,
    morePackages: (name: string) => `Un emballage de plus de ${q(name)}`,
    fewerPackages: (name: string) => `Un emballage de moins de ${q(name)}`,
    each: (price: string) => `${price} l’unité`,
    comment: 'Note pour le magasin',
    commentHint: 'Où laisser la commande, ou par quoi remplacer ce qui manquerait.',
    total: 'Total',
    products: (count: number) => plural(count, { one: '# produit', other: '# produits' }),
    place: (total: string) => `Commander pour ${total}`,
    placeShort: 'Commander',
    placing: 'Envoi de la commande…',
    nothingChosen: 'Cochez au moins un produit à commander.',
    /** The order and the store's cart together fall short of its minimum order. */
    belowMinimum: (store: string, minimum: string, more: string) =>
      `${store} accepte les commandes à partir de ${minimum}, en comptant ce qui est déjà dans votre panier ${store}. Ajoutez encore ${more}, ici ou sur le site de ${store}, sinon la commande ne pourra pas y être terminée.`,
    pickerTitle: (name: string) => `Produit pour ${q(name)}`,
    search: 'Rechercher dans le magasin',
    searching: 'Recherche…',
    noResults: 'Rien trouvé. Essayez d’autres mots.',
    placed: 'Commande passée',
    placedNumber: (store: string, number: string) =>
      `${store} a accepté votre commande n°\u00A0${number}.`,
    placedCart:
      'Ce que vous avez commandé est maintenant dans le panier. À la livraison, appuyez sur Acheté et tout retourne à sa place.',
    viewAtStore: 'Voir sur le site du magasin',
    done: 'Terminé',
    lastOrder: (date: string, number: string) =>
      `Dernière commande\u00A0: ${date}, n°\u00A0${number}`,
    lastCart: (date: string) =>
      `Mis dans le panier du magasin pour la dernière fois\u00A0: ${date}`,
    signIn: {
      title: (store: string) => `Se connecter à ${store}`,
      intro: (store: string) =>
        `${store} prend les commandes dans votre propre compte. Connectez-vous avec votre téléphone\u00A0: ${store} vous envoie un code par SMS, sans mot de passe.`,
      privacy:
        'Votre numéro n’est pas conservé. La connexion est gardée chiffrée, et vous pouvez vous déconnecter à tout moment depuis le menu Magasin en ligne.',
      phone: 'Numéro de téléphone',
      phoneHint: 'Un numéro de mobile ukrainien',
      phoneInvalid: 'Saisissez un numéro de mobile ukrainien\u00A0: +380 et neuf chiffres.',
      sendCode: 'Envoyer le code',
      sending: 'Demande du code…',
      codeSent: (phone: string) => `Un SMS avec le code part vers ${phone}.`,
      code: 'Code reçu par SMS',
      codeInvalid: 'Saisissez les chiffres du SMS.',
      confirm: 'Se connecter',
      confirming: 'Connexion…',
      otherPhone: 'Un autre numéro',
    },
    account: {
      signedInAs: (label: string) => `Connecté avec ${label}`,
      signOut: (store: string) => `Se déconnecter de ${store}`,
      signedOut: (store: string) => `Déconnecté de ${store}.`,
    },
    inCart: {
      title: (store: string) => `Dans votre panier ${store}`,
      text: (store: string) =>
        `Terminez la commande sur le site de ${store}\u00A0: choisissez la livraison et le paiement à la réception.`,
      open: (store: string) => `Ouvrir le panier ${store}`,
    },
    errors: {
      accountRequired: 'Reconnectez-vous au magasin pour commander.',
      wrongCode: 'Ce code n’a pas fonctionné. Vérifiez-le et réessayez.',
      signInExpired: 'La connexion a expiré. Demandez un nouveau code.',
      storeChanged:
        'Cette liste se commande maintenant dans un autre magasin, ou dans aucun. Rouvrez le formulaire de commande.',
      listChanged: 'La liste a changé entre-temps. Rouvrez le formulaire de commande.',
      unavailable:
        'Certains produits ne sont plus disponibles. Choisissez-en d’autres pour ceux qui sont signalés.',
      rejected: (reason: string) =>
        reason === ''
          ? 'Le magasin a refusé la commande.'
          : `Le magasin a refusé la commande\u00A0: ${reason}`,
      unreachable: 'Le magasin ne répond pas pour le moment. Réessayez un peu plus tard.',
      tooMany: 'Trop de demandes au magasin. Attendez une minute, puis réessayez.',
    },
  },

  data: {
    title: 'Données',
    import: 'Importer',
    importHint: 'Ajouter des articles depuis une sauvegarde ou une autre application',
    export: 'Exporter',
    exportHint: 'Enregistrer vos emplacements et tout ce qu’ils contiennent dans un fichier Excel',
    exporting: 'Préparation du fichier…',
    exported: 'Enregistré dans vos téléchargements.',
    exportFailed: 'Impossible d’exporter vos réserves.',
    importFrom: 'Importer depuis',
    sources: {
      'pantry-pal': {
        name: 'Sauvegarde Pantry Pal',
        hint: `Un fichier enregistré avec ${q('Exporter')}`,
        steps: [
          `Dans Pantry Pal, ouvrez ${q('Données')} dans le menu ⋮ et choisissez ${q('Exporter')}.`,
          'Transférez le fichier .xlsx enregistré sur cet appareil.',
          'Choisissez-le ci-dessous.',
        ],
        note: 'Rien n’est remplacé\u00A0: ce qui est déjà là reste tel quel, et les articles supprimés depuis la sauvegarde reviennent.',
      },
      'kitchen-pal': {
        name: 'KitchenPal',
        hint: 'Le fichier Excel exporté par KitchenPal',
        steps: [
          'Dans KitchenPal, exportez votre inventaire dans un fichier Excel.',
          'Transférez le fichier .xlsx sur cet appareil.',
          'Choisissez-le ci-dessous.',
        ],
        note: 'Rien n’est remplacé\u00A0: tout s’ajoute à ce que vous avez, donc un fichier importé deux fois ajoute tout deux fois.',
      },
    },
    chooseFile: 'Choisir un fichier',
    fileHint: 'Un fichier Excel (.xlsx)',
    fileSize: (kilobytes: number) => `${formatNumber(kilobytes)}\u00A0Ko`,
    submit: 'Importer',
    submitting: 'Importation…',
    done: 'Terminé',
    summary: {
      title: 'Importation terminée',
      createdItems: 'Nouveaux articles',
      updatedItems: 'Articles complétés',
      restoredItems: 'Articles restaurés',
      unchangedItems: 'Articles déjà présents',
      addedUnits: 'Unités ajoutées',
      nothingNew: 'Rien de nouveau\u00A0: tout le contenu du fichier est déjà là.',
      newLocations: (names: readonly string[]) =>
        `${plural(names.length, { one: 'Nouvel emplacement\u00A0:', other: 'Nouveaux emplacements\u00A0:' })} ${formatList(names.map(q))}`,
      capped: (max: number) =>
        `Un article contient au plus ${formatNumber(max)} unités, donc ceci a été laissé de côté\u00A0:`,
      cappedItem: (name: string, count: number) => `${q(name)}\u00A0: ${formatNumber(count)}`,
      skipped: (count: number) =>
        plural(count, { one: '# ligne ignorée', other: '# lignes ignorées' }),
      skippedRow: (sheet: string, row: number, name: string | null, reason: string) =>
        `${sheet}, ligne ${formatNumber(row)}${name === null ? '' : ` (${q(name)})`}\u00A0: ${reason}`,
      reasons: {
        'no-name': 'pas de nom',
        'no-quantity': 'pas de quantité',
        'nothing-left': 'il n’en reste rien',
        'unknown-item': 'désigne un article absent du fichier',
        'invalid-value': 'une valeur illisible',
      },
    },
    errors: {
      notAWorkbook:
        'Ce n’est pas un fichier Excel (.xlsx). Choisissez le fichier exporté par l’application.',
      wrongFormat: {
        'pantry-pal':
          'Ce fichier n’est pas une sauvegarde Pantry Pal, ou une version plus récente de Pantry Pal l’a créé.',
        'kitchen-pal':
          'Ce fichier n’est pas un export KitchenPal\u00A0: il n’a pas de colonnes Product et Pieces.',
      },
      tooManyRows: (max: number) =>
        `Ce fichier dépasse ${formatNumber(max)} lignes, plus qu’une importation n’en accepte.`,
      tooLarge: (megabytes: number) =>
        `Ce fichier est trop volumineux\u00A0: une importation accepte jusqu’à ${formatNumber(megabytes)}\u00A0Mo.`,
    },
  },

  assistant: {
    open: 'Parler à l’assistant',
    title: 'Assistant',
    intro:
      'Écrivez avec vos mots ce que vous avez utilisé, acheté ou rangé. Vous verrez chaque changement avant que rien ne soit enregistré.',
    placeholder: 'Dans la cuisine, il me reste 3 paquets de pâtes, plus un à moitié entamé',
    length: (used: number, max: number) => `${formatNumber(used)} / ${formatNumber(max)}`,
    interpret: 'Voir les changements',
    interpreting: 'Lecture…',
    offline:
      'L’assistant a besoin d’une connexion. Votre texte reste ici jusqu’à votre retour en ligne.',
    editText: 'Modifier le texte',
    preview: 'Cochez les changements à faire',
    nothingFound: 'Ce texte ne dit pas quoi changer.',
    unresolved: 'Non compris',
    unresolvedReason: 'Rien chez vous ne correspond à ceci.',
    apply: (count: number) =>
      plural(count, { one: 'Appliquer # changement', other: 'Appliquer # changements' }),
    applyShort: 'Appliquer',
    applying: 'Application…',
    applied: (count: number) =>
      plural(count, { one: '# changement appliqué.', other: '# changements appliqués.' }),
    someItem: 'un article',
    quoted: (text: string) => q(text),
    actions: {
      addItem: (name: string, space: string) => `Ajouter ${q(name)} → ${space}`,
      addUnits: (name: string) => `Plus de ${q(name)}`,
      setQuantity: (name: string, amount: string) => `${q(name)} : ${amount} maintenant`,
      useUp: (name: string) => `Utilisé : ${q(name)}`,
      discard: (name: string) => `Jeté : ${q(name)}`,
      updateUnit: (name: string) => `${q(name)}, l’un d’eux`,
      moveItem: (name: string, space: string) => `Déplacer ${q(name)} → ${space}`,
      addToList: (name: string, list: string) => `Mettre ${q(name)} sur ${q(list)}`,
      checkEntry: (name: string) => `Dans le panier : ${q(name)}`,
      uncheckEntry: (name: string) => `Encore à acheter : ${q(name)}`,
      buyEntry: (name: string) => `Acheté : ${q(name)}`,
      removeEntry: (name: string, list: string) => `Retirer ${q(name)} de ${q(list)}`,
    },
    details: {
      all: 'tout',
      some: (count: number, of: number) => `${formatNumber(count)} sur ${formatNumber(of)}`,
      opened: (date: string) => `ouvert le ${date}`,
      left: (percent: string) => `reste ${percent}`,
      expires: (date: string) => `à consommer avant le ${date}`,
      newItem: 'nouveau',
      toBuy: (amount: string) => `${amount} à acheter`,
      restocked: (amount: string) => `${amount} de retour en réserve`,
    },
    errors: {
      unavailable: 'L’assistant n’est pas disponible sur ce serveur.',
      tooMany: 'Trop de demandes d’affilée. Attendez une minute, puis réessayez.',
      unreadable: 'L’assistant n’a pas pu lire ce texte. Essayez de le formuler autrement.',
      busy: 'L’assistant est occupé. Réessayez dans un instant.',
    },
  },

  connect: {
    heading: 'Connecter un assistant',
    title: (client: string) => `Connecter ${q(client)}\u00A0?`,
    access: (client: string) =>
      `${q(client)} pourra voir et modifier tout ce qui se trouve dans vos foyers\u00A0: emplacements, articles et listes de courses, en votre nom.`,
    redirect: (host: string) => `Votre réponse sera envoyée à ${host}.`,
    revoke: 'Vous pourrez le déconnecter à tout moment depuis votre profil.',
    allow: 'Autoriser',
    allowing: 'Connexion…',
    deny: 'Refuser',
    leaving: 'Retour à l’assistant…',
    expired:
      'Cette demande a expiré ou a déjà reçu une réponse. Recommencez la connexion depuis l’assistant.',
    incomplete: 'Ce lien est incomplet. Recommencez la connexion depuis l’assistant.',
    backToApp: 'Retour à Pantry Pal',
  },

  connections: {
    title: 'Assistants connectés',
    intro:
      'Dites à Claude, ChatGPT ou un autre assistant ce que vous avez utilisé ou acheté, et il met vos réserves à jour. Dans ses réglages, ajoutez un connecteur personnalisé avec cette adresse\u00A0:',
    copy: 'Copier',
    copied: 'Copié',
    none: 'Aucun assistant connecté pour l’instant.',
    since: (date: string) => `Connecté le ${date}`,
    lastUsed: (date: string) => `dernière utilisation le ${date}`,
    disconnect: 'Déconnecter',
    disconnecting: 'Déconnexion…',
    loadFailed: 'Impossible de charger les assistants connectés.',
  },

  notifications: {
    title: 'Notifications',
    intro:
      'Suivez vos réserves sur cet appareil, même quand l’app est fermée. Chaque appareil a ses propres réglages.',
    loadFailed: 'Impossible de charger les réglages des notifications.',
    unsupported: 'Ce navigateur ne peut pas afficher les notifications de Pantry Pal.',
    needsInstall:
      'Sur un iPhone ou un iPad, ajoutez d’abord Pantry Pal à l’écran d’accueil (Partager, puis «\u00A0Sur l’écran d’accueil\u00A0»), puis activez les notifications depuis l’app ainsi ajoutée.',
    blocked:
      'Les notifications sont bloquées pour ce site. Autorisez-les dans les réglages du site de votre navigateur, puis revenez ici.',
    turnOn: 'Activer les notifications',
    turningOn: 'Activation…',
    notAllowed: 'Les notifications n’ont pas été autorisées\u00A0: rien n’a changé.',
    turnOnFailed: 'Impossible d’activer les notifications. Réessayez.',
    saveFailed: 'Impossible d’enregistrer la modification. Réessayez.',
    topicsLegend: 'M’avertir pour',
    topics: {
      expiry: {
        label: 'Dernier jour pour utiliser un produit',
        hint: (time: string) => `À ${time}, ce qui expire aujourd’hui.`,
      },
      'list-added': {
        label: 'Ajouts à une liste de courses',
        hint: 'Ce qu’un autre membre ajoute, ou ce qu’il a fini.',
      },
      'list-bought': {
        label: 'Courses faites',
        hint: 'Quand un autre membre marque des articles d’une liste comme achetés.',
      },
      members: {
        label: 'Membres du foyer',
        hint: 'Quelqu’un rejoint votre foyer, ou vous ajoute au sien.',
      },
    },
    sendTest: 'Envoyer un test',
    sendingTest: 'Envoi…',
    testSent: 'Envoyé. La notification devrait apparaître dans un instant.',
    testFailed: 'Le test n’a pas pu être envoyé. Réessayez plus tard.',
    turnOff: 'Désactiver sur cet appareil',
    turningOff: 'Désactivation…',
  },

  recipes: {
    title: 'Recettes',
    tabs: 'Listes de recettes',
    favourites: 'Favoris',
    recommendations: 'Suggestions',
    cookable: 'Avec ce que j’ai',
    add: 'Ajouter par un lien',
    loadFailed: 'Impossible de charger les recettes.',
    retry: 'Réessayer',
    noFavourites: 'Aucune recette favorite pour l’instant',
    noFavouritesHint:
      'Ajoutez-en une à partir du lien d’un site de recettes, ou enregistrez une suggestion.',
    noRecommendations: 'Aucune suggestion pour l’instant',
    noCookable: 'Rien à cuisiner avec ce que vous avez pour l’instant',
    noCookableHint:
      'Les recettes apparaissent ici dès que vos articles disent ce qu’ils sont\u00A0: choisissez un ingrédient dans le détail d’un article.',
    servings: (servings: string) => `Portions : ${servings}`,
    ingredientCount: (count: number) =>
      plural(count, { one: '# ingrédient', other: '# ingrédients' }),
    ingredients: 'Ingrédients',
    inStock: (have: number, total: number) =>
      `${formatNumber(have)} sur ${formatNumber(total)} à la maison`,
    haveIt: 'À la maison',
    method: 'Préparation',
    cookware: 'Il vous faut',
    source: 'Recette d’origine',
    writtenIn: (language: string) => `Langue d’origine : ${language}`,
    save: 'Ajouter aux favoris',
    unsave: 'Retirer des favoris',
    remove: 'Supprimer la recette',
    removeTitle: (title: string) => `Supprimer ${q(title)} ?`,
    removeConfirm: 'Supprimer',
    back: 'Retour aux recettes',
    notFound: 'Cette recette n’existe plus.',
    changeFailed: 'Impossible d’enregistrer la modification. Réessayez.',
    added: (title: string) => `${q(title)} ajoutée aux favoris`,
    timeUnits: { min: 'min', h: 'h' } as Record<string, string>,
    untagged: (count: number) =>
      plural(count, {
        one: '# aliment ne dit pas ce qu’il est\u00A0: les recettes ne peuvent pas le compter.',
        other:
          '# aliments ne disent pas ce qu’ils sont\u00A0: les recettes ne peuvent pas les compter.',
      }),
    tagItems: 'Identifier',
    tagging: 'Identification…',
    tagged: (tagged: number, left: number) =>
      left === 0
        ? plural(tagged, {
            one: 'C’est fait\u00A0: # aliment identifié.',
            other: 'C’est fait\u00A0: # aliments identifiés.',
          })
        : `${plural(tagged, { one: '# identifié', other: '# identifiés' })}\u00A0; ${plural(left, {
            one: 'choisissez un ingrédient dans les détails de l’autre.',
            other: 'choisissez un ingrédient dans les détails des # autres.',
          })}`,
    showUntagged: 'Les voir',
    similar: 'un produit proche',
    staple: 'toujours là',
    buyMissing: (count: number) => `Acheter ce qui manque (${formatNumber(count)})`,
    bought: (count: number, list: string) =>
      count === 0
        ? `Déjà sur ${q(list)}`
        : plural(count, {
            one: `# article ajouté à ${q(list)}`,
            other: `# articles ajoutés à ${q(list)}`,
          }),
    missing: {
      open: (name: string) => `${name}\u00A0: pas à la maison`,
      title: (name: string) => name,
      haveIt: 'Je l’ai',
      haveItHint: 'Choisissez l’article\u00A0: toutes les recettes le compteront.',
      searching: 'Recherche dans les provisions…',
      noCandidates: 'Rien dans les provisions n’y ressemble.',
      otherItem: 'Un autre article',
      addItem: 'L’ajouter aux provisions',
      addItemHint: (space: string) => `Un, dans ${q(space)}`,
      buy: 'L’acheter',
      buyHint: 'L’ajouter à la liste de courses',
      staple: 'Toujours à la maison',
      stapleHint:
        'Pour le sel, le poivre, l’huile\u00A0: les recettes ne le compteront jamais comme manquant.',
      tagged: (item: string, ingredient: string) =>
        `${q(item)} est maintenant\u00A0: ${ingredient}`,
      itemAdded: (name: string) => `${q(name)} ajouté aux provisions`,
      stapleAdded: (name: string) => `${name}\u00A0: toujours à la maison`,
      notStaple: 'Pas toujours à la maison',
      stapleRemoved: (name: string) => `${name} est de nouveau compté d’après les provisions`,
    },
    cook: {
      open: 'Cuisiné',
      title: 'Qu’est-ce qui a été utilisé\u202F?',
      intro: 'Les lignes cochées sont retirées des provisions. Vous pourrez annuler ensuite.',
      servings: 'Portions',
      fewer: 'Moins de portions',
      more: 'Plus de portions',
      loading: 'Calcul…',
      nothing: 'Cette recette ne prend rien dans les provisions.',
      apply: 'Retirer des provisions',
      applying: 'Retrait…',
      done: (title: string) => `Retiré des provisions pour ${q(title)}`,
      undo: 'Annuler',
      undoing: 'Remise en place…',
      undone: 'Remis dans les provisions',
      undoPartly: (skipped: number) =>
        plural(skipped, {
          one: 'Remis en place, sauf # unité modifiée depuis',
          other: 'Remis en place, sauf # unités modifiées depuis',
        }),
      stale: 'Les provisions ont changé entre-temps\u00A0: vérifiez la liste à nouveau.',
      usedUp: (count: number, unit: string) => `−${formatNumber(count)} ${unit}`,
      left: (percent: string) => `il restera ${percent}`,
      from: (item: string) => `de ${q(item)}`,
      short: 'pas assez à la maison',
      skip: {
        staple: 'toujours à la maison',
        'not-at-home': 'pas à la maison',
        unknown: 'non reconnu',
        'no-amount': 'sans quantité',
        'no-size': 'l’article n’indique pas de contenance',
        'other-measure': 'la recette et l’article ne le mesurent pas pareil',
        negligible: 'trop peu',
      } as Record<string, string>,
    },
    import: {
      title: 'Ajouter une recette',
      url: 'Lien vers la recette',
      hint: 'Une page d’un site de recettes. La plupart des sites balisent leurs recettes pour les moteurs de recherche ; ces pages peuvent être ajoutées.',
      submit: 'Ajouter',
      submitting: 'Ajout…',
      errors: {
        invalidUrl: 'Saisissez un lien commençant par http:// ou https://',
        blockedUrl: 'Cette adresse ne peut pas être ouverte.',
        unreachable: 'La page ne s’est pas ouverte. Vérifiez le lien ou réessayez plus tard.',
        notAPage: 'Ce lien ne mène pas à une page web.',
        noRecipe: 'Aucune recette trouvée : le site ne balise pas ses recettes.',
        tooMany: (max: number) => `Un foyer peut garder jusqu’à ${formatNumber(max)} recettes.`,
      },
    },
  },
} satisfies Messages;
