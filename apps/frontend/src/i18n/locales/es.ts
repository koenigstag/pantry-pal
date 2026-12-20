import { formatList, formatNumber, plural, type PluralForms } from '../format';
import type { Messages } from '../messages';

/*
 * Spanish, as written in Spain (`es-ES`). Every key of the English catalog,
 * checked by `satisfies Messages`. Plurals take `one` (1) and `other`, as
 * `Intl.PluralRules('es')` picks them; `many` (round millions) falls back to
 * `other`.
 *
 * Instructions use the familiar imperative ("Introduce un nombre."), and typed
 * names are quoted «like this».
 */

function expiryDescription(days: number): string {
  if (days < 0) {
    return plural(-days, { one: 'Caducó hace # día', other: 'Caducó hace # días' });
  }
  if (days === 0) return 'Caduca hoy';
  return plural(days, { one: 'Caduca en # día', other: 'Caduca en # días' });
}

const COUNT_NOUNS = new Map<string, PluralForms>([
  ['pcs', { one: 'ud.', other: 'uds.' }],
  ['bag', { one: 'bolsa', other: 'bolsas' }],
  ['blister', { one: 'blíster', other: 'blísteres' }],
  ['bottle', { one: 'botella', other: 'botellas' }],
  ['box', { one: 'caja', other: 'cajas' }],
  ['can', { one: 'lata', other: 'latas' }],
  ['jar', { one: 'tarro', other: 'tarros' }],
  ['pack', { one: 'paquete', other: 'paquetes' }],
  ['pill', { one: 'pastilla', other: 'pastillas' }],
  ['tube', { one: 'tubo', other: 'tubos' }],
]);

const CATEGORY_NAMES = new Map<string, string>([
  ['produce', 'Frutas y verduras'],
  ['dairy', 'Lácteos'],
  ['meat', 'Carne'],
  ['fish', 'Pescado'],
  ['grains', 'Cereales y harinas'],
  ['canned', 'Conservas'],
  ['frozen', 'Congelados'],
  ['spices', 'Especias'],
  ['beverages', 'Bebidas'],
  ['medicine', 'Medicamentos'],
  ['personal-care', 'Higiene personal'],
  ['cleaning', 'Limpieza'],
  ['other', 'Otros'],
]);

const articles = (count: number, before: string, after = ''): string =>
  plural(count, { one: `${before}# artículo${after}`, other: `${before}# artículos${after}` });

export const es = {
  app: {
    name: 'Pantry Pal',
  },

  nav: {
    label: 'Menú principal',
    storage: 'Despensa',
    shopping: 'Compras',
    planner: 'Planificador',
    profile: 'Perfil',
  },

  common: {
    cancel: 'Cancelar',
    back: 'Atrás',
    close: 'Cerrar',
    retry: 'Reintentar',
    loading: 'Cargando…',
    comingSoon: 'Próximamente',
  },

  connection: {
    idle: 'No conectado',
    connecting: 'Conectando…',
    online: 'En directo',
    offline: 'Sin conexión',
  },

  household: {
    defaultName: 'Casa',
  },

  errors: {
    loadFailed: 'No se ha podido cargar la despensa.',
    quantityNotSaved:
      'No se ha podido guardar la nueva cantidad, así que se vuelve a mostrar la guardada.',
    deleteFailed: (count: number) =>
      plural(count, {
        one: 'No se ha podido eliminar # artículo.',
        other: 'No se han podido eliminar # artículos.',
      }),
    moveFailed: (count: number) =>
      plural(count, {
        one: 'No se ha podido mover # artículo.',
        other: 'No se han podido mover # artículos.',
      }),
    unreachable:
      'No se ha podido conectar con el servidor. Comprueba la conexión y vuelve a intentarlo.',
    changeRefused: (reason: string) => `No se ha podido guardar un cambio: ${reason}`,
    itemGone: 'Este artículo se ha eliminado mientras tanto.',
  },

  categories: {
    name: (code: string, label: string): string => CATEGORY_NAMES.get(code) ?? label,
  },

  storage: {
    title: 'Despensa',
    locations: 'Lugares de almacenamiento',
    search: 'Buscar artículos',
    searchPlaceholder: 'Buscar artículos',
    clearSearch: 'Borrar búsqueda',
    closeSearch: 'Cerrar búsqueda',
    moreActions: 'Más acciones',
    addItem: 'Añadir artículo',
    selectAll: 'Seleccionar todo',
    editLocations: 'Editar lugares de almacenamiento',
    refresh: 'Actualizar',
    itemCount: (count: number) => articles(count, ''),
    matchCount: (count: number) =>
      plural(count, { one: '# coincidencia', other: '# coincidencias' }),
    noMatches: (query: string, location: string) =>
      `Nada en «${location}» coincide con «${query}».`,
    noLocations: 'Este hogar todavía no tiene lugares de almacenamiento.',
    fallbackLocation: 'Otros',
  },

  sort: {
    menu: 'Ordenar por',
    current: (field: string) => `Orden: ${field}`,
    fields: {
      name: 'Nombre',
      expiry: 'Caducidad',
      quantity: 'Cantidad',
      size: 'Tamaño',
      added: 'Añadidos recientemente',
    },
    ascending: 'Orden ascendente',
    descending: 'Orden descendente',
  },

  selection: {
    toolbar: 'Artículos seleccionados',
    count: (count: number) => plural(count, { one: '# seleccionado', other: '# seleccionados' }),
    clear: 'Borrar la selección',
    delete: 'Eliminar la selección',
    addToShoppingList: 'Añadir la selección a una lista de la compra',
    move: 'Mover la selección a otro lugar',
  },

  item: {
    select: (name: string) => `Seleccionar «${name}»`,
    expiryBadge: (days: number) => `${formatNumber(days)}\u00A0d`,
    expiryDescription,
    amount: (quantity: number, unit: string) => `${formatNumber(quantity)}\u00A0${unit}`,
    amountWithSize: (quantity: number, unit: string, size: number, sizeUnit: string) =>
      `${formatNumber(quantity)}\u00A0${unit} ×\u00A0${formatNumber(size)}\u00A0${sizeUnit}`,
    sizeWithCount: (quantity: number, size: number, sizeUnit: string) =>
      `${formatNumber(quantity)} ×\u00A0${formatNumber(size)}\u00A0${sizeUnit}`,
    quantity: (name: string) => `Cantidad de «${name}»`,
    increase: (name: string) => `Aumentar la cantidad de «${name}»`,
    decrease: (name: string) => `Reducir la cantidad de «${name}»`,
    remove: (name: string) => `Quitar «${name}»`,
  },

  removeSheet: {
    title: (name: string) => `¿Quitar «${name}»?`,
    usedIt: 'Ya lo he usado; añadirlo a la lista de la compra',
    usedItOnList: (list: string) => `Ya lo he usado; añadirlo a «${list}»`,
    justDelete: 'Solo quiero eliminarlo',
  },

  addToList: {
    title: (count: number) => articles(count, 'Añadir ', ' a'),
    usedUpTitle: (name: string) => `Añadir «${name}» a`,
    usedUpHint: 'La próxima vez que se acabe, irá ahí por sí solo.',
    alreadyOn: 'Ya está en esta lista',
    someAlreadyOn: (count: number) =>
      plural(count, { one: '# ya está en ella', other: '# ya están en ella' }),
    newList: 'Nueva lista',
    added: (count: number, list: string) =>
      `${plural(count, { one: '# artículo añadido', other: '# artículos añadidos' })} a «${list}».`,
    nothingAdded: (list: string) => `Ya estaba en «${list}».`,
    usedUpAdded: (name: string, list: string) => `«${name}» está en «${list}».`,
  },

  deleteSheet: {
    title: (count: number) => articles(count, '¿Eliminar ', '?'),
    confirm: 'Eliminar',
  },

  moveSheet: {
    title: (count: number) => articles(count, 'Mover ', ' a'),
  },

  locationEditor: {
    title: 'Editar lugares de almacenamiento',
    name: 'Nombre del lugar',
    newPlaceholder: 'Nombre del lugar nuevo',
    unnamed: 'Lugar nuevo',
    add: 'Añadir lugar',
    limitReached: (max: number) =>
      `Un hogar puede tener hasta ${formatNumber(max)} lugares de almacenamiento.`,
    remove: (name: string) => `Eliminar «${name}»`,
    restore: (name: string) => `Conservar «${name}»`,
    deletedOnSave: 'Se eliminará al guardar.',
    moveItemsTo: (count: number) =>
      plural(count, {
        one: 'Se eliminará al guardar. Mover su artículo a',
        other: 'Se eliminará al guardar. Mover sus # artículos a',
      }),
    nowhereToMove: (count: number) =>
      plural(count, {
        one: 'Su artículo necesita otro lugar guardado al que moverse.',
        other: 'Sus # artículos necesitan otro lugar guardado al que moverse.',
      }),
    nameRequired: 'Introduce un nombre.',
    nameTaken: 'Ya hay otro lugar con este nombre.',
    fallbackHint:
      'No se puede renombrar ni eliminar: aquí van los artículos de los lugares eliminados.',
    save: 'Guardar',
    saving: 'Guardando…',
    saveFailed: 'No se han podido guardar los lugares de almacenamiento.',
    changedElsewhere:
      'Otra persona ha cambiado los lugares mientras editabas. Sus cambios ya están en la lista: revísala y vuelve a guardar.',
    reorder: (name: string) => `Reordenar «${name}»`,
    sortable: 'reordenable',
    dragInstructions:
      'Para reordenar un lugar, pulsa Espacio o Intro en su asa, muévelo con las flechas arriba y abajo y vuelve a pulsar Espacio o Intro para soltarlo. Pulsa Escape para cancelar.',
    pickedUp: (name: string, position: number, total: number) =>
      `«${name}» seleccionado, en la posición ${formatNumber(position)} de ${formatNumber(total)}.`,
    movedTo: (name: string, position: number, total: number) =>
      `«${name}» movido a la posición ${formatNumber(position)} de ${formatNumber(total)}.`,
    dropped: (name: string, position: number, total: number) =>
      `«${name}» soltado en la posición ${formatNumber(position)} de ${formatNumber(total)}.`,
    dropCancelled: (name: string) => `Reordenación cancelada. «${name}» ha vuelto a su sitio.`,
  },

  addItem: {
    title: 'Añadir artículo',
    submit: 'Añadir',
    submitting: 'Añadiendo…',
  },

  units: {
    countNoun: (code: string, count: number, label: string): string => {
      const forms = COUNT_NOUNS.get(code);
      return forms === undefined ? label : plural(count, forms);
    },
    symbol: (_code: string, label: string): string => label,
    kinds: {
      mass: 'Peso',
      volume: 'Volumen',
      count: 'Cantidad',
    },
  },

  itemForm: {
    name: 'Nombre',
    namePlaceholder: 'Leche entera',
    location: 'Lugar',
    category: 'Categoría',
    edible: 'Comestible',
    quantity: 'Cantidad',
    howMany: 'Cuántos',
    decreaseQuantity: 'Reducir la cantidad',
    increaseQuantity: 'Aumentar la cantidad',
    unit: 'Unidad',
    sizeValue: 'Contenido de cada uno',
    sizeHint: 'Opcional: lo que contiene cada uno, por ejemplo 400 g.',
    sizeUnit: 'Unidad del contenido',
    noSizeUnit: 'Sin unidad',
    expires: 'Fecha de caducidad',
    clearExpires: 'Borrar la fecha de caducidad',
    opened: 'Abierto el',
    openedToday: 'Hoy',
    clearOpened: 'Borrar la fecha de apertura',
    periodAfterOpening: 'Consumir en (días tras abrirlo)',
    shoppingList: 'Lista de la compra',
    shoppingListHint: 'Cuando se acabe, irá a esta lista por sí solo.',
    noShoppingList: 'Ninguna',
    archivedList: (name: string) => `«${name}» (archivada)`,
    notes: 'Notas',
    conflict: (fields: string) =>
      `Otra persona ha cambiado ${fields} mientras editabas. Al guardar se conservarán tus valores.`,
  },

  fieldErrors: {
    generic: 'Revisa este valor.',
    name: 'Introduce un nombre.',
    locationId: 'Elige un lugar.',
    category: 'Elige una categoría.',
    quantity: (min: number, max: number) =>
      `Introduce un número entero de ${formatNumber(min)} a ${formatNumber(max)}.`,
    unit: 'Elige una unidad.',
    sizeValue: (max: number, decimals: number) =>
      `Introduce un número mayor que 0, hasta ${formatNumber(max)}, con ${formatNumber(decimals)} decimales como máximo.`,
    sizeUnit: 'Elige una unidad.',
    sizeUnitRequired: 'Elige una unidad para el contenido.',
    sizeValueRequired: 'Introduce el contenido o borra su unidad.',
    date: 'Introduce una fecha válida.',
    openedInFuture: 'La fecha de apertura no puede ser futura.',
    periodAfterOpeningDays: (max: number) =>
      `Introduce un número entero de días de 1 a ${formatNumber(max)}.`,
    notes: (max: number) => `Las notas pueden tener ${formatNumber(max)} caracteres como máximo.`,
    defaultShoppingListId: 'Elige una lista de la compra.',
    fillPercent: 'Elige cuánto queda.',
  },

  itemDetails: {
    edit: 'Editar',
    editTitle: 'Editar artículo',
    save: 'Guardar',
    saving: 'Guardando…',
    details: 'Detalles',
    quantity: 'Cantidad',
    expiry: 'Caducidad',
    noExpiry: 'Sin fecha de caducidad',
    notes: 'Notas',
    added: 'Añadido',
    updated: 'Última actualización',
    remove: 'Quitar artículo',
    shopping: 'Compras',
    defaultList: (list: string) => `Cuando se acabe, irá a «${list}».`,
    noDefaultList: 'Cuando se acabe, no irá a ninguna lista por sí solo.',
    defaultListArchived: (list: string) =>
      `Cuando se acabe, no irá a ninguna lista mientras «${list}» esté archivada.`,
    onLists: (lists: string) => `Ahora en: ${lists}.`,
    addToList: 'Añadir a una lista de la compra',
  },
  subItems: {
    group: (amount: string, state: string) => `${amount} · ${state}`,
    unopened: 'Sin abrir',
    opened: (date: string) => `Abierto el ${date}`,
    left: (percent: string) => `Queda un ${percent}`,
    goodUntil: (date: string) => `Usar antes del ${date}`,
    addMore: 'Añadir más',
    openToday: (count: number) => (count === 1 ? 'Abrirlo hoy' : 'Abrir uno hoy'),
    howMuchLeft: 'Cuánto queda',
    opensToday: (full: string) => `Por debajo del ${full}, cuenta como abierto hoy.`,
    changeDates: 'Cambiar fechas',
    usedUp: (count: number) => (count === 1 ? 'Lo he usado' : 'He usado uno'),
    threwOut: (count: number) => (count === 1 ? 'Lo he tirado' : 'He tirado uno'),
    deleteOne: (count: number) => (count === 1 ? 'Eliminarlo' : 'Eliminar uno'),
    deleteHint: 'Añadido por error',
    addTitle: 'Añadir más',
    add: 'Añadir',
    changeTitle: 'Cambiar fechas',
    applyTo: 'Aplicar a',
    outOf: (total: number) => `Cuántos de los ${formatNumber(total)} de esta fila`,
  },

  discardSheet: {
    title: '¿Descartar los cambios?',
    discard: 'Descartar',
    keepEditing: 'Seguir editando',
  },

  profile: {
    title: 'Perfil',
    email: 'Correo electrónico',
    household: 'Hogar',
    language: 'Idioma',
    languageHint: 'La página se volverá a cargar en el idioma elegido.',
    languageFailed: 'No se ha podido cambiar el idioma.',
  },

  details: {
    title: 'Datos',
    name: 'Nombre',
    nameHint: 'Lo ven las personas con las que compartes un hogar.',
    birthDate: 'Fecha de nacimiento',
    birthDateHint: 'Solo tú puedes verla.',
    clearBirthDate: 'Borrar la fecha de nacimiento',
    units: 'Unidades',
    unitSystems: {
      metric: { name: 'Métrico', examples: 'g, kg, ml, l' },
      imperial: { name: 'Imperial', examples: 'oz, lb, fl oz, cup' },
    },
    householdName: 'Nombre del hogar',
    save: 'Guardar cambios',
    saving: 'Guardando…',
    saved: 'Datos guardados.',
    fieldErrors: {
      displayName: (max: number) => `Escribe un nombre de hasta ${formatNumber(max)} caracteres.`,
      birthDate: (fromYear: string) => `Escribe una fecha entre ${fromYear} y hoy.`,
      householdName: (max: number) => `Escribe un nombre de hasta ${formatNumber(max)} caracteres.`,
    },
  },

  auth: {
    signInTitle: 'Iniciar sesión',
    signUpTitle: 'Crear una cuenta',
    step: (current: number, total: number) =>
      `Paso ${formatNumber(current)} de ${formatNumber(total)}`,
    email: 'Correo electrónico',
    password: 'Contraseña',
    passwordHint: (min: number) =>
      plural(min, { one: 'Al menos # carácter.', other: 'Al menos # caracteres.' }),
    continueWithGoogle: 'Continuar con Google',
    continueWithEmail: 'Continuar con correo electrónico',
    otherMethods: 'Otras formas de iniciar sesión',
    otherSignUpMethods: 'Otras formas de registrarte',
    continue: 'Continuar',
    changeEmail: 'Cambiar el correo electrónico',
    signIn: 'Iniciar sesión',
    signingIn: 'Iniciando sesión…',
    signUp: 'Crear cuenta',
    signingUp: 'Creando cuenta…',
    noAccount: '¿Aún no tienes cuenta?',
    toSignUp: 'Crea una',
    haveAccount: '¿Ya tienes cuenta?',
    toSignIn: 'Inicia sesión',
    signOut: 'Cerrar sesión',
    signingOut: 'Cerrando sesión…',
    invalidCredentials: 'El correo electrónico o la contraseña no son correctos.',
    emailTaken: 'Ya existe una cuenta con este correo electrónico.',
    tooManyAttempts: 'Demasiados intentos. Espera un minuto y vuelve a intentarlo.',
    offline:
      'No se ha podido conectar con el servidor. Comprueba la conexión y vuelve a intentarlo.',
    failed: 'Algo ha salido mal. Vuelve a intentarlo.',
    sessionEnded: 'Tu sesión ha terminado. Vuelve a iniciar sesión para continuar.',
    fieldErrors: {
      email: 'Introduce una dirección de correo electrónico.',
      passwordRequired: 'Introduce tu contraseña.',
      password: (min: number, max: number) =>
        `Usa entre ${formatNumber(min)} y ${formatNumber(max)} caracteres.`,
    },
    dev: {
      hint: 'Inicia sesión con cualquier correo electrónico, sin contraseña, mientras el backend se ejecute con DEV_AUTH=true.',
      submit: 'Iniciar sesión sin contraseña',
      unavailable: 'El backend no se está ejecutando con DEV_AUTH=true.',
    },
  },

  welcome: {
    title: (app: string) => `Te damos la bienvenida a ${app}`,
    intro: 'Unas preguntas opcionales. Puedes cambiar las respuestas más adelante en tu perfil.',
    storageSpaces: 'Lugares de almacenamiento',
    storageSpacesHint: (fallback: string) =>
      `Desmarca los que no necesites. «${fallback}» siempre se queda: allí va lo que había en un lugar eliminado.`,
    finish: 'Terminar',
    finishing: 'Guardando…',
    skip: 'Omitir por ahora',
  },

  changePassword: {
    title: 'Contraseña',
    current: 'Contraseña actual',
    next: 'Nueva contraseña',
    submit: 'Cambiar contraseña',
    saving: 'Cambiando…',
    changed: 'Contraseña cambiada. Se ha cerrado la sesión en tus otros dispositivos.',
    incorrect: 'La contraseña actual no es correcta.',
    sameAsCurrent: 'Elige una contraseña distinta de la actual.',
    currentRequired: 'Introduce tu contraseña actual.',
  },

  shopping: {
    title: 'Compras',
    lists: 'Listas de la compra',
    editLists: 'Editar listas de la compra',
    listName: 'Nombre de la lista',
    defaultListName: 'Mi lista de la compra',
    create: 'Crear',
    creating: 'Creando…',
    nameRequired: (max: number) => `Introduce un nombre de hasta ${formatNumber(max)} caracteres.`,
    nameTaken: 'Ya hay otra lista de la compra con este nombre.',
    limitReached: (max: number) =>
      `Un hogar puede tener hasta ${formatNumber(max)} listas de la compra.`,
    moreActions: 'Más acciones',
    refresh: 'Actualizar',
    share: 'Compartir la lista',
    nothingToShare: 'No queda nada por comprar en esta lista.',
    copied: 'Lista copiada. Pégala en un mensaje.',
    shareFailed: 'No se ha podido compartir la lista.',
    shareLine: (name: string, amount: string) => `• ${name} — ${amount}`,
    noLists: 'Aún no hay listas de la compra.',
    createFirst: 'Crear una lista de la compra',
    emptyList: (list: string) => `Todavía no hay nada en «${list}».`,
    emptyHint: 'En Despensa, selecciona artículos o abre uno y añádelo a una lista.',
    toBuy: (count: number) => plural(count, { other: '# por comprar' }),
    inCart: 'En el carro',
    left: (count: number) => plural(count, { one: 'queda #', other: 'quedan #' }),
    noneLeft: 'no queda ninguno',
    increase: (name: string) => `Comprar más «${name}»`,
    decrease: (name: string) => `Comprar menos «${name}»`,
    remove: (name: string) => `Quitar «${name}» de la lista`,
    quantity: (name: string) => `Cantidad de «${name}» que comprar`,
    markBought: (count: number) => plural(count, { one: '# comprado', other: '# comprados' }),
    markingBought: 'Marcando…',
    markBoughtHint:
      'Los artículos comprados vuelven a su lugar de almacenamiento y salen de la lista.',
    markedBought: (count: number) =>
      plural(count, {
        one: '# artículo ha vuelto a la despensa.',
        other: '# artículos han vuelto a la despensa.',
      }),
    changedElsewhere:
      'Alguien ha cambiado esta lista mientras tanto. Revísala y vuelve a marcar los artículos como comprados.',
  },

  shoppingListEditor: {
    title: 'Editar listas de la compra',
    name: 'Nombre de la lista de la compra',
    newPlaceholder: 'Nombre de la lista nueva',
    unnamed: 'Lista nueva',
    add: 'Añadir lista',
    empty: 'Aún no hay listas de la compra.',
    limitReached: (max: number) =>
      `Un hogar puede tener hasta ${formatNumber(max)} listas de la compra, contando las archivadas.`,
    archive: (name: string) => `Archivar «${name}»`,
    unarchive: (name: string) => `Restaurar «${name}»`,
    archivedHeading: 'Archivadas',
    archivedHint: 'Ocultas, y no se les añade nada hasta que se restauren.',
    remove: (name: string) => `Eliminar «${name}»`,
    restore: (name: string) => `Conservar «${name}»`,
    deletedOnSave: (count: number) =>
      count === 0
        ? 'Se eliminará al guardar.'
        : plural(count, {
            one: 'Se eliminará al guardar, con el artículo que tiene.',
            other: 'Se eliminará al guardar, con los # artículos que tiene.',
          }),
    nameRequired: 'Introduce un nombre.',
    nameTaken: 'Ya hay otra lista de la compra con este nombre.',
    save: 'Guardar',
    saving: 'Guardando…',
    saveFailed: 'No se han podido guardar las listas de la compra.',
    changedElsewhere:
      'Otra persona ha cambiado las listas de la compra mientras editabas. Sus cambios ya están en la lista: revísala y vuelve a guardar.',
  },

  order: {
    demoStore: 'Tienda de demostración',
    chooseStore: 'Tienda en línea',
    storeSheetTitle: (list: string) => `Pedir «${list}» a`,
    storeSheetHint:
      'Así cualquiera del hogar podrá pedir allí, en unos toques, todo lo que queda por comprar.',
    noStore: 'Sin tienda',
    noStoreHint: 'Compra lo de esta lista por tu cuenta',
    current: 'Elegida',
    storeSaved: (store: string, list: string) => `«${list}» se pide ahora a ${store}.`,
    storeCleared: (list: string) => `«${list}» ya no tiene tienda.`,
    orderFrom: (store: string) => `Pedir a ${store}`,
    title: (store: string) => `Pedir a ${store}`,
    loading: 'Buscando todo en la tienda…',
    offline: 'Para pedir hace falta conexión. Vuelve a intentarlo cuando estés en línea.',
    nothingToOrder: 'No queda nada por comprar en esta lista.',
    intro:
      'Cada cosa que queda por comprar está emparejada con un producto de la tienda. Revísalos, cambia los que quieras y desmarca lo que vayas a comprar en otro sitio.',
    onList: (amount: string) => `${amount} en la lista`,
    remembered: 'Como la última vez',
    noMatch: (store: string) => `No se encontró nada en ${store}.`,
    choose: 'Elegir un producto',
    change: 'Cambiar',
    include: (name: string) => `Pedir «${name}»`,
    outOfStock: 'Agotado',
    pickAnother: 'Ya no está disponible: elige otro producto.',
    packages: (name: string) => `Cuántos envases de «${name}»`,
    morePackages: (name: string) => `Un envase más de «${name}»`,
    fewerPackages: (name: string) => `Un envase menos de «${name}»`,
    each: (price: string) => `${price} c/u`,
    comment: 'Nota para la tienda',
    commentHint: 'Dónde dejar el pedido o con qué sustituir lo que falte.',
    total: 'Total',
    products: (count: number) => plural(count, { one: '# producto', other: '# productos' }),
    place: (total: string) => `Pedir por ${total}`,
    placeShort: 'Pedir',
    placing: 'Enviando el pedido…',
    nothingChosen: 'Marca al menos un producto para pedir.',
    pickerTitle: (name: string) => `Producto para «${name}»`,
    search: 'Buscar en la tienda',
    searching: 'Buscando…',
    noResults: 'No se encontró nada. Prueba con otras palabras.',
    placed: 'Pedido realizado',
    placedNumber: (store: string, number: string) =>
      `${store} ha aceptado tu pedido n.º\u00A0${number}.`,
    placedCart:
      'Lo que has pedido está ahora en el carro. Cuando llegue, pulsa Comprado y volverá a su sitio.',
    viewAtStore: 'Verlo en la tienda',
    done: 'Listo',
    lastOrder: (date: string, number: string) => `Último pedido: ${date}, n.º\u00A0${number}`,
    errors: {
      storeChanged:
        'Esta lista se pide ahora a otra tienda, o a ninguna. Vuelve a abrir el formulario del pedido.',
      listChanged: 'La lista ha cambiado mientras tanto. Vuelve a abrir el formulario del pedido.',
      unavailable: 'Algunos productos ya no están disponibles. Elige otros para los marcados.',
      rejected: (reason: string) =>
        reason === ''
          ? 'La tienda ha rechazado el pedido.'
          : `La tienda ha rechazado el pedido: ${reason}`,
      unreachable: 'La tienda no responde ahora mismo. Inténtalo de nuevo más tarde.',
      tooMany: 'Demasiadas solicitudes a la tienda. Espera un minuto y vuelve a intentarlo.',
    },
  },

  data: {
    title: 'Datos',
    import: 'Importar',
    importHint: 'Añade artículos desde una copia de seguridad o desde otra aplicación',
    export: 'Exportar',
    exportHint:
      'Guarda tus lugares de almacenamiento y todo lo que contienen en un archivo de Excel',
    exporting: 'Preparando el archivo…',
    exported: 'Guardado en tus descargas.',
    exportFailed: 'No se ha podido exportar tu despensa.',
    importFrom: 'Importar desde',
    sources: {
      'pantry-pal': {
        name: 'Copia de seguridad de Pantry Pal',
        hint: 'Un archivo guardado con «Exportar»',
        steps: [
          'En Pantry Pal, abre «Datos» en el menú ⋮ y elige «Exportar».',
          'Pasa a este dispositivo el archivo .xlsx que se guarda.',
          'Elígelo abajo.',
        ],
        note: 'No se sustituye nada: lo que ya está se queda como está, y los artículos eliminados después de la copia vuelven.',
      },
      'kitchen-pal': {
        name: 'KitchenPal',
        hint: 'El archivo de Excel que exporta KitchenPal',
        steps: [
          'En KitchenPal, exporta el inventario de tu despensa a un archivo de Excel.',
          'Pasa el archivo .xlsx a este dispositivo.',
          'Elígelo abajo.',
        ],
        note: 'No se sustituye nada: todo se suma a lo que tienes, así que un archivo importado dos veces lo suma dos veces.',
      },
    },
    chooseFile: 'Elegir un archivo',
    fileHint: 'Un archivo de Excel (.xlsx)',
    fileSize: (kilobytes: number) => `${formatNumber(kilobytes)}\u00A0KB`,
    submit: 'Importar',
    submitting: 'Importando…',
    done: 'Hecho',
    summary: {
      title: 'Importación terminada',
      createdItems: 'Artículos nuevos',
      updatedItems: 'Artículos repuestos',
      restoredItems: 'Artículos recuperados',
      unchangedItems: 'Artículos que ya estaban',
      addedUnits: 'Unidades añadidas',
      nothingNew: 'Nada nuevo: todo lo del archivo ya está aquí.',
      newLocations: (names: readonly string[]) =>
        `${plural(names.length, { one: 'Nuevo lugar de almacenamiento:', other: 'Nuevos lugares de almacenamiento:' })} ${formatList(names.map((name) => `«${name}»`))}`,
      capped: (max: number) =>
        `Un artículo admite hasta ${formatNumber(max)} unidades, así que esto se ha quedado fuera:`,
      cappedItem: (name: string, count: number) => `«${name}»: ${formatNumber(count)}`,
      skipped: (count: number) =>
        plural(count, { one: 'Se ha omitido # fila', other: 'Se han omitido # filas' }),
      skippedRow: (sheet: string, row: number, name: string | null, reason: string) =>
        `${sheet}, fila ${formatNumber(row)}${name === null ? '' : ` («${name}»)`}: ${reason}`,
      reasons: {
        'no-name': 'sin nombre',
        'no-quantity': 'sin cantidad',
        'nothing-left': 'no queda nada',
        'unknown-item': 'nombra un artículo que el archivo no tiene',
        'invalid-value': 'un valor que no se puede leer',
      },
    },
    errors: {
      notAWorkbook:
        'Esto no es un archivo de Excel (.xlsx). Elige el archivo que exportó la aplicación.',
      wrongFormat: {
        'pantry-pal':
          'Este archivo no es una copia de seguridad de Pantry Pal, o lo creó una versión más reciente de Pantry Pal.',
        'kitchen-pal':
          'Este archivo no es una exportación de KitchenPal: no tiene las columnas Product y Pieces.',
      },
      tooManyRows: (max: number) =>
        `Este archivo tiene más de ${formatNumber(max)} filas, más de las que admite una importación.`,
      tooLarge: (megabytes: number) =>
        `Este archivo es demasiado grande: una importación admite hasta ${formatNumber(megabytes)}\u00A0MB.`,
    },
  },

  assistant: {
    open: 'Contárselo al asistente',
    title: 'Asistente',
    intro:
      'Escribe con tus palabras lo que has usado, comprado o guardado. Verás cada cambio antes de que se guarde nada.',
    placeholder: 'En la cocina me quedan 3 paquetes de pasta, más uno a medias',
    length: (used: number, max: number) => `${formatNumber(used)} / ${formatNumber(max)}`,
    interpret: 'Ver los cambios',
    interpreting: 'Leyendo…',
    offline:
      'El asistente necesita conexión. Lo que has escrito se queda aquí hasta que vuelvas a estar en línea.',
    editText: 'Editar el texto',
    preview: 'Marca los cambios que quieres hacer',
    nothingFound: 'Este texto no dice qué cambiar.',
    unresolved: 'No entendido',
    unresolvedReason: 'No coincide con nada de tu despensa.',
    apply: (count: number) =>
      plural(count, { one: 'Aplicar # cambio', other: 'Aplicar # cambios' }),
    applyShort: 'Aplicar',
    applying: 'Aplicando…',
    applied: (count: number) =>
      plural(count, { one: '# cambio aplicado.', other: '# cambios aplicados.' }),
    someItem: 'un artículo',
    quoted: (text: string) => `«${text}»`,
    actions: {
      addItem: (name: string, space: string) => `Añadir «${name}» → ${space}`,
      addUnits: (name: string) => `Más «${name}»`,
      setQuantity: (name: string, amount: string) => `«${name}»: ahora ${amount}`,
      useUp: (name: string) => `Gastado: «${name}»`,
      discard: (name: string) => `Tirado: «${name}»`,
      updateUnit: (name: string) => `«${name}», uno de ellos`,
      moveItem: (name: string, space: string) => `Mover «${name}» → ${space}`,
      addToList: (name: string, list: string) => `Poner «${name}» en «${list}»`,
      checkEntry: (name: string) => `En el carrito: «${name}»`,
      uncheckEntry: (name: string) => `Otra vez por comprar: «${name}»`,
      buyEntry: (name: string) => `Comprado: «${name}»`,
      removeEntry: (name: string, list: string) => `Quitar «${name}» de «${list}»`,
    },
    details: {
      all: 'todo',
      some: (count: number, of: number) => `${formatNumber(count)} de ${formatNumber(of)}`,
      opened: (date: string) => `abierto el ${date}`,
      left: (percent: string) => `queda ${percent}`,
      expires: (date: string) => `caduca el ${date}`,
      newItem: 'nuevo',
      toBuy: (amount: string) => `comprar ${amount}`,
      restocked: (amount: string) => `${amount} de vuelta a la despensa`,
    },
    errors: {
      unavailable: 'El asistente no está disponible en este servidor.',
      tooMany: 'Demasiadas peticiones seguidas. Espera un minuto y vuelve a intentarlo.',
      unreadable: 'El asistente no ha podido leer este texto. Prueba a decirlo de otra forma.',
      busy: 'El asistente está ocupado. Vuelve a intentarlo en un momento.',
    },
  },

  connect: {
    heading: 'Conectar un asistente',
    title: (client: string) => `¿Conectar «${client}»?`,
    access: (client: string) =>
      `«${client}» podrá ver y cambiar todo lo de tus hogares: lugares de almacenamiento, artículos y listas de la compra, en tu nombre.`,
    redirect: (host: string) => `Tu respuesta irá a ${host}.`,
    revoke: 'Puedes desconectarlo cuando quieras desde tu perfil.',
    allow: 'Permitir',
    allowing: 'Conectando…',
    deny: 'Denegar',
    leaving: 'Volviendo al asistente…',
    expired:
      'Esta solicitud ha caducado o ya tiene respuesta. Vuelve a empezar la conexión desde el asistente.',
    incomplete: 'Este enlace está incompleto. Vuelve a empezar la conexión desde el asistente.',
    backToApp: 'Volver a Pantry Pal',
  },

  connections: {
    title: 'Asistentes conectados',
    intro:
      'Cuéntale a Claude, ChatGPT u otro asistente lo que has usado o comprado, y actualizará tu despensa. En sus ajustes, añade un conector personalizado con esta dirección:',
    copy: 'Copiar',
    copied: 'Copiado',
    none: 'Todavía no hay ningún asistente conectado.',
    since: (date: string) => `Conectado el ${date}`,
    lastUsed: (date: string) => `último uso el ${date}`,
    disconnect: 'Desconectar',
    disconnecting: 'Desconectando…',
    loadFailed: 'No se han podido cargar los asistentes conectados.',
  },

  notifications: {
    title: 'Notificaciones',
    intro:
      'Entérate de lo que pasa en tu despensa en este dispositivo, aunque la app esté cerrada. Cada dispositivo tiene sus propios interruptores.',
    loadFailed: 'No se ha podido cargar la configuración de las notificaciones.',
    unsupported: 'Este navegador no puede mostrar notificaciones de Pantry Pal.',
    needsInstall:
      'En un iPhone o iPad, primero añade Pantry Pal a la pantalla de inicio (Compartir y luego «Añadir a pantalla de inicio») y activa las notificaciones desde ahí.',
    blocked:
      'Las notificaciones están bloqueadas para este sitio. Permítelas en la configuración del sitio del navegador y vuelve aquí.',
    turnOn: 'Activar notificaciones',
    turningOn: 'Activando…',
    notAllowed: 'No se han permitido las notificaciones, así que no ha cambiado nada.',
    turnOnFailed: 'No se han podido activar las notificaciones. Inténtalo de nuevo.',
    saveFailed: 'No se ha podido guardar el cambio. Inténtalo de nuevo.',
    topicsLegend: 'Avisarme de',
    topics: {
      expiry: {
        label: 'Último día para usar algo',
        hint: (time: string) => `A las ${time}, lo que caduca hoy.`,
      },
      'list-added': {
        label: 'Novedades en una lista de la compra',
        hint: 'Lo que añade otro miembro o lo que se le acaba.',
      },
      'list-bought': {
        label: 'Compras hechas',
        hint: 'Cuando otro miembro marca como comprado algo de una lista.',
      },
      members: {
        label: 'Miembros del hogar',
        hint: 'Alguien se une a tu hogar o te añade al suyo.',
      },
    },
    sendTest: 'Enviar una prueba',
    sendingTest: 'Enviando…',
    testSent: 'Enviada. Debería aparecer en un momento.',
    testFailed: 'No se ha podido enviar la prueba. Inténtalo más tarde.',
    turnOff: 'Desactivar en este dispositivo',
    turningOff: 'Desactivando…',
  },

  planner: {
    title: 'Planificador',
    description: 'La planificación de comidas llegará pronto.',
  },
} satisfies Messages;
