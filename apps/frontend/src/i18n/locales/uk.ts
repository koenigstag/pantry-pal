import { formatList, formatNumber, plural, type PluralForms } from '../format';
import type { Messages } from '../messages';

/*
 * Ukrainian. Every key of the English catalog, checked by `satisfies Messages`.
 * Plurals take `one` (1, 21), `few` (2–4, 22–24), `many` (0, 5–20) and `other`
 * (fractions), as `Intl.PluralRules('uk')` picks them.
 *
 * Names the household typed are quoted «like this», so a sentence never has to
 * decline a word it did not write.
 */

function expiryDescription(days: number): string {
  if (days < 0) {
    return plural(-days, {
      one: 'Прострочено # день тому',
      few: 'Прострочено # дні тому',
      many: 'Прострочено # днів тому',
      other: 'Прострочено # дня тому',
    });
  }
  if (days === 0) return 'Спливає сьогодні';
  return plural(days, {
    one: 'Спливає через # день',
    few: 'Спливає через # дні',
    many: 'Спливає через # днів',
    other: 'Спливає через # дня',
  });
}

const COUNT_NOUNS = new Map<string, PluralForms>([
  ['pcs', { other: 'шт.' }],
  ['bag', { one: 'пакет', few: 'пакети', many: 'пакетів', other: 'пакета' }],
  ['blister', { one: 'блістер', few: 'блістери', many: 'блістерів', other: 'блістера' }],
  ['bottle', { one: 'пляшка', few: 'пляшки', many: 'пляшок', other: 'пляшки' }],
  ['box', { one: 'коробка', few: 'коробки', many: 'коробок', other: 'коробки' }],
  ['can', { one: 'бляшанка', few: 'бляшанки', many: 'бляшанок', other: 'бляшанки' }],
  ['jar', { one: 'банка', few: 'банки', many: 'банок', other: 'банки' }],
  ['pack', { one: 'упаковка', few: 'упаковки', many: 'упаковок', other: 'упаковки' }],
  ['pill', { one: 'таблетка', few: 'таблетки', many: 'таблеток', other: 'таблетки' }],
  ['tube', { one: 'тюбик', few: 'тюбики', many: 'тюбиків', other: 'тюбика' }],
]);

/** Metric symbols only: imperial units keep their conventional English abbreviations. */
const UNIT_SYMBOLS = new Map<string, string>([
  ['g', 'г'],
  ['kg', 'кг'],
  ['ml', 'мл'],
  ['l', 'л'],
]);

const CATEGORY_NAMES = new Map<string, string>([
  ['produce', 'Овочі та фрукти'],
  ['dairy', 'Молочні продукти'],
  ['meat', 'М’ясо'],
  ['fish', 'Риба'],
  ['grains', 'Крупи та борошняне'],
  ['canned', 'Консерви'],
  ['frozen', 'Заморожене'],
  ['spices', 'Спеції'],
  ['beverages', 'Напої'],
  ['medicine', 'Ліки'],
  ['personal-care', 'Особиста гігієна'],
  ['cleaning', 'Побутова хімія'],
  ['other', 'Інше'],
]);

const items = (count: number, before: string, after = ''): string =>
  plural(count, {
    one: `${before}# предмет${after}`,
    few: `${before}# предмети${after}`,
    many: `${before}# предметів${after}`,
    other: `${before}# предмета${after}`,
  });

export const uk = {
  app: {
    name: 'Pantry Pal',
  },

  nav: {
    label: 'Головне меню',
    storage: 'Зберігання',
    shopping: 'Покупки',
    recipes: 'Рецепти',
    profile: 'Профіль',
  },

  common: {
    cancel: 'Скасувати',
    back: 'Назад',
    close: 'Закрити',
    retry: 'Спробувати ще раз',
    loading: 'Завантаження…',
    comingSoon: 'Незабаром',
  },

  connection: {
    idle: 'Не підключено',
    connecting: 'Підключення…',
    online: 'Онлайн',
    offline: 'Офлайн',
  },

  household: {
    defaultName: 'Дім',
  },

  errors: {
    loadFailed: 'Не вдалося завантажити ваші запаси.',
    quantityNotSaved: 'Не вдалося зберегти нову кількість, тому показано збережену.',
    deleteFailed: (count: number) => items(count, 'Не вдалося видалити ', '.'),
    moveFailed: (count: number) => items(count, 'Не вдалося перемістити ', '.'),
    unreachable: 'Не вдалося зв’язатися із сервером. Перевірте з’єднання й спробуйте знову.',
    changeRefused: (reason: string) => `Не вдалося зберегти зміну: ${reason}`,
    itemGone: 'Цей предмет тим часом видалили.',
  },

  categories: {
    name: (code: string, label: string): string => CATEGORY_NAMES.get(code) ?? label,
  },

  storage: {
    title: 'Зберігання',
    locations: 'Місця зберігання',
    search: 'Пошук предметів',
    searchPlaceholder: 'Пошук предметів',
    clearSearch: 'Очистити пошук',
    closeSearch: 'Закрити пошук',
    moreActions: 'Інші дії',
    addItem: 'Додати предмет',
    selectAll: 'Вибрати все',
    editLocations: 'Редагувати місця зберігання',
    refresh: 'Оновити',
    itemCount: (count: number) => items(count, ''),
    matchCount: (count: number) =>
      plural(count, { one: '# збіг', few: '# збіги', many: '# збігів', other: '# збігу' }),
    noMatches: (query: string, location: string) =>
      `У місці зберігання «${location}» немає збігів із «${query}».`,
    noMatchesAnywhere: (query: string) => `У жодному місці зберігання немає збігів із «${query}».`,
    noLocations: 'У цьому домогосподарстві ще немає місць зберігання.',
    withoutIngredient: 'Без інгредієнта',
    allHaveIngredientsAnywhere: 'У всіх продуктів вказано інгредієнт.',
    allHaveIngredients: (location: string) =>
      `Усе в місці зберігання «${location}» має інгредієнт.`,
    fallbackLocation: 'Інше',
  },

  sort: {
    menu: 'Сортування',
    current: (field: string) => `Сортування: ${field}`,
    fields: {
      name: 'Назва',
      expiry: 'Термін придатності',
      quantity: 'Кількість',
      size: 'Розмір',
      added: 'Нещодавно додані',
    },
    ascending: 'За зростанням',
    descending: 'За спаданням',
  },

  selection: {
    toolbar: 'Вибрані предмети',
    count: (count: number) => plural(count, { other: 'Вибрано: #' }),
    clear: 'Скасувати вибір',
    delete: 'Видалити вибрані',
    addToShoppingList: 'Додати вибрані до списку покупок',
    move: 'Перемістити вибрані в інше місце зберігання',
  },

  item: {
    select: (name: string) => `Вибрати «${name}»`,
    expiryBadge: (days: number) => `${formatNumber(days)}\u00A0д`,
    expiryDescription,
    amount: (quantity: number, unit: string) => `${formatNumber(quantity)}\u00A0${unit}`,
    amountWithSize: (quantity: number, unit: string, size: number, sizeUnit: string) =>
      `${formatNumber(quantity)}\u00A0${unit} ×\u00A0${formatNumber(size)}\u00A0${sizeUnit}`,
    sizeWithCount: (quantity: number, size: number, sizeUnit: string) =>
      `${formatNumber(quantity)} ×\u00A0${formatNumber(size)}\u00A0${sizeUnit}`,
    quantity: (name: string) => `Кількість: «${name}»`,
    increase: (name: string) => `Збільшити кількість: «${name}»`,
    decrease: (name: string) => `Зменшити кількість: «${name}»`,
    remove: (name: string) => `Прибрати «${name}»`,
  },

  removeSheet: {
    title: (name: string) => `Прибрати «${name}»?`,
    usedIt: 'Вже використано — додати до списку покупок',
    usedItOnList: (list: string) => `Вже використано — додати до «${list}»`,
    justDelete: 'Просто видалити',
  },

  addToList: {
    title: (count: number) => items(count, 'Куди додати ', '?'),
    usedUpTitle: (name: string) => `Куди додати «${name}»?`,
    usedUpHint: 'Коли закінчиться наступного разу, його буде додано туди автоматично.',
    alreadyOn: 'Уже в цьому списку',
    someAlreadyOn: (count: number) => plural(count, { other: 'Уже в ньому: #' }),
    newList: 'Новий список',
    added: (count: number, list: string) => `${items(count, 'Додано ')} до «${list}».`,
    nothingAdded: (list: string) => `Уже в «${list}».`,
    usedUpAdded: (name: string, list: string) => `«${name}» — у списку «${list}».`,
  },

  deleteSheet: {
    title: (count: number) => items(count, 'Видалити ', '?'),
    confirm: 'Видалити',
  },

  moveSheet: {
    title: (count: number) => items(count, 'Куди перемістити ', '?'),
  },

  locationEditor: {
    title: 'Редагувати місця зберігання',
    name: 'Назва місця зберігання',
    newPlaceholder: 'Назва нового місця',
    unnamed: 'Нове місце зберігання',
    add: 'Додати місце зберігання',
    limitReached: (max: number) =>
      `У домогосподарстві може бути до ${formatNumber(max)} місць зберігання.`,
    remove: (name: string) => `Видалити «${name}»`,
    restore: (name: string) => `Залишити «${name}»`,
    deletedOnSave: 'Буде видалено після збереження.',
    moveItemsTo: (count: number) =>
      items(count, 'Буде видалено після збереження. Куди перемістити ', ':'),
    nowhereToMove: (count: number) =>
      items(count, 'Потрібне інше збережене місце зберігання, куди перемістити ', '.'),
    nameRequired: 'Введіть назву.',
    nameTaken: 'Інше місце зберігання вже має таку назву.',
    fallbackHint:
      'Не можна перейменувати чи видалити: сюди переміщуються предмети з видалених місць зберігання.',
    save: 'Зберегти',
    saving: 'Збереження…',
    saveFailed: 'Не вдалося зберегти місця зберігання.',
    changedElsewhere:
      'Хтось інший змінив місця зберігання, поки ви редагували. Їхні зміни вже в списку: перевірте його та збережіть знову.',
    reorder: (name: string) => `Змінити порядок: «${name}»`,
    sortable: 'можна перемістити',
    dragInstructions:
      'Щоб змінити порядок, натисніть Пробіл або Enter на ручці, перемістіть рядок клавішами зі стрілками вгору та вниз, а потім знову натисніть Пробіл або Enter. Esc скасовує переміщення.',
    pickedUp: (name: string, position: number, total: number) =>
      `Взято «${name}», позиція ${formatNumber(position)} з ${formatNumber(total)}.`,
    movedTo: (name: string, position: number, total: number) =>
      `«${name}» тепер на позиції ${formatNumber(position)} з ${formatNumber(total)}.`,
    dropped: (name: string, position: number, total: number) =>
      `«${name}» залишено на позиції ${formatNumber(position)} з ${formatNumber(total)}.`,
    dropCancelled: (name: string) => `Переміщення скасовано. «${name}» повернуто на місце.`,
  },

  addItem: {
    title: 'Додати предмет',
    submit: 'Додати',
    submitting: 'Додавання…',
  },

  units: {
    countNoun: (code: string, count: number, label: string): string => {
      const forms = COUNT_NOUNS.get(code);
      return forms === undefined ? label : plural(count, forms);
    },
    symbol: (code: string, label: string): string => UNIT_SYMBOLS.get(code) ?? label,
    kinds: {
      mass: 'Вага',
      volume: 'Об’єм',
      count: 'Кількість',
    },
  },

  itemForm: {
    name: 'Назва',
    namePlaceholder: 'Молоко',
    location: 'Місце зберігання',
    category: 'Категорія',
    edible: 'Їстівне',
    ingredient: 'Інгредієнт',
    ingredientHint: 'Що це, для рецептів: шукайте будь-якою мовою. Назви з Open Food Facts.',
    ingredientPlaceholder: 'Пошук інгредієнтів',
    ingredientChangePlaceholder: 'Знайти інший',
    clearIngredient: 'Прибрати інгредієнт',
    ingredientSuggested: 'Можливо:',
    ingredientSearching: 'Пошук…',
    ingredientOffline: 'Для пошуку потрібне з’єднання.',
    ingredientNoMatches: (query: string) => `Жоден інгредієнт не збігається з «${query}».`,
    quantity: 'Кількість',
    howMany: 'Скільки',
    decreaseQuantity: 'Зменшити кількість',
    increaseQuantity: 'Збільшити кількість',
    unit: 'Одиниця',
    sizeValue: 'В одній одиниці',
    sizeHint: 'Необов’язково: скільки вміщує одна одиниця, наприклад 400 г.',
    sizeUnit: 'Одиниця вмісту',
    noSizeUnit: 'Без одиниці',
    expires: 'Придатне до',
    clearExpires: 'Очистити дату придатності',
    opened: 'Відкрито',
    openedToday: 'Сьогодні',
    clearOpened: 'Очистити дату відкриття',
    periodAfterOpening: 'Використати протягом (днів після відкриття)',
    shoppingList: 'Список покупок',
    shoppingListHint: 'Коли закінчиться, потрапить у цей список автоматично.',
    noShoppingList: 'Немає',
    archivedList: (name: string) => `«${name}» (в архіві)`,
    notes: 'Нотатки',
    conflict: (fields: string) =>
      `Хтось інший змінив поля (${fields}), поки ви редагували. Під час збереження залишаться ваші значення.`,
  },

  fieldErrors: {
    generic: 'Перевірте це значення.',
    name: 'Введіть назву.',
    locationId: 'Виберіть місце зберігання.',
    category: 'Виберіть категорію.',
    ingredientId: 'Виберіть інгредієнт зі списку.',
    quantity: (min: number, max: number) =>
      `Введіть ціле число від ${formatNumber(min)} до ${formatNumber(max)}.`,
    unit: 'Виберіть одиницю.',
    sizeValue: (max: number, decimals: number) =>
      `Введіть число, більше за 0 і не більше за ${formatNumber(max)}, з не більше ніж ${formatNumber(decimals)} знаками після коми.`,
    sizeUnit: 'Виберіть одиницю.',
    sizeUnitRequired: 'Виберіть одиницю вмісту.',
    sizeValueRequired: 'Введіть вміст або очистьте його одиницю.',
    date: 'Введіть правильну дату.',
    openedInFuture: 'Дата відкриття не може бути в майбутньому.',
    periodAfterOpeningDays: (max: number) =>
      `Введіть ціле число днів від 1 до ${formatNumber(max)}.`,
    notes: (max: number) => `Нотатки можуть містити до ${formatNumber(max)} символів.`,
    defaultShoppingListId: 'Виберіть список покупок.',
    fillPercent: 'Вкажіть, скільки залишилося.',
  },

  itemDetails: {
    edit: 'Редагувати',
    editTitle: 'Редагування',
    save: 'Зберегти',
    saving: 'Збереження…',
    details: 'Деталі',
    ingredient: 'Інгредієнт',
    quantity: 'Кількість',
    expiry: 'Термін придатності',
    noExpiry: 'Без терміну придатності',
    notes: 'Нотатки',
    added: 'Додано',
    updated: 'Оновлено',
    remove: 'Прибрати предмет',
    shopping: 'Покупки',
    defaultList: (list: string) => `Коли закінчиться, потрапить до списку «${list}».`,
    noDefaultList: 'Коли закінчиться, сам не потрапить ні до якого списку.',
    defaultListArchived: (list: string) =>
      `Коли закінчиться, ні до якого списку не потрапить, доки «${list}» в архіві.`,
    onLists: (lists: string) => `Зараз у списках: ${lists}.`,
    addToList: 'Додати до списку покупок',
  },
  subItems: {
    group: (amount: string, state: string) => `${amount} · ${state}`,
    unopened: 'Не відкрито',
    opened: (date: string) => `Відкрито ${date}`,
    left: (percent: string) => `Залишилося ${percent}`,
    goodUntil: (date: string) => `Використати до ${date}`,
    addMore: 'Додати ще',
    // «1 з 3» rather than a numeral that would have to agree with the unit's noun.
    openToday: (count: number) =>
      count === 1 ? 'Відкрити сьогодні' : `Відкрити 1 з ${formatNumber(count)} сьогодні`,
    howMuchLeft: 'Скільки залишилося',
    opensToday: (full: string) => `Менше ніж ${full} означає, що відкрито сьогодні.`,
    changeDates: 'Змінити дати',
    usedUp: (count: number) =>
      count === 1 ? 'Використано' : `Використано 1 з ${formatNumber(count)}`,
    threwOut: (count: number) => (count === 1 ? 'Викинуто' : `Викинуто 1 з ${formatNumber(count)}`),
    deleteOne: (count: number) =>
      count === 1 ? 'Видалити' : `Видалити 1 з ${formatNumber(count)}`,
    deleteHint: 'Додано помилково',
    addTitle: 'Додати ще',
    add: 'Додати',
    changeTitle: 'Змінити дати',
    applyTo: 'Застосувати до',
    outOf: (total: number) => `Скільки з ${formatNumber(total)} у цьому рядку`,
  },

  discardSheet: {
    title: 'Скасувати зміни?',
    discard: 'Не зберігати',
    keepEditing: 'Продовжити редагування',
  },

  profile: {
    title: 'Профіль',
    email: 'Ел. пошта',
    household: 'Домогосподарство',
    language: 'Мова',
    languageHint: 'Сторінка перезавантажиться обраною мовою.',
    languageFailed: 'Не вдалося змінити мову.',
  },

  details: {
    title: 'Дані',
    name: 'Ім’я',
    nameHint: 'Його бачать люди, з якими ви ділите домогосподарство.',
    birthDate: 'Дата народження',
    birthDateHint: 'Її бачите лише ви.',
    clearBirthDate: 'Очистити дату народження',
    units: 'Одиниці виміру',
    unitSystems: {
      metric: { name: 'Метрична', examples: 'г, кг, мл, л' },
      imperial: { name: 'Імперська', examples: 'oz, lb, fl oz, cup' },
    },
    householdName: 'Назва домогосподарства',
    save: 'Зберегти зміни',
    saving: 'Збереження…',
    saved: 'Дані збережено.',
    fieldErrors: {
      displayName: (max: number) => `Введіть ім’я до ${formatNumber(max)} символів.`,
      birthDate: (fromYear: string) => `Введіть дату від ${fromYear} року до сьогодні.`,
      householdName: (max: number) => `Введіть назву до ${formatNumber(max)} символів.`,
    },
  },

  auth: {
    signInTitle: 'Вхід',
    signUpTitle: 'Створення облікового запису',
    step: (current: number, total: number) =>
      `Крок ${formatNumber(current)} з ${formatNumber(total)}`,
    email: 'Ел. пошта',
    password: 'Пароль',
    passwordHint: (min: number) =>
      plural(min, {
        one: 'Щонайменше # символ.',
        few: 'Щонайменше # символи.',
        many: 'Щонайменше # символів.',
        other: 'Щонайменше # символу.',
      }),
    continueWithGoogle: 'Продовжити з Google',
    continueWithEmail: 'Продовжити з ел. поштою',
    otherMethods: 'Інші способи входу',
    otherSignUpMethods: 'Інші способи реєстрації',
    continue: 'Продовжити',
    changeEmail: 'Змінити ел. пошту',
    signIn: 'Увійти',
    signingIn: 'Вхід…',
    signUp: 'Створити обліковий запис',
    signingUp: 'Створення облікового запису…',
    noAccount: 'Ще немає облікового запису?',
    toSignUp: 'Створіть його',
    haveAccount: 'Уже маєте обліковий запис?',
    toSignIn: 'Увійдіть',
    signOut: 'Вийти',
    signingOut: 'Вихід…',
    invalidCredentials: 'Неправильна ел. пошта або пароль.',
    emailTaken: 'Обліковий запис із цією ел. поштою вже існує.',
    tooManyAttempts: 'Забагато спроб. Зачекайте хвилину й спробуйте знову.',
    offline: 'Не вдалося зв’язатися із сервером. Перевірте з’єднання й спробуйте знову.',
    failed: 'Щось пішло не так. Спробуйте знову.',
    sessionEnded: 'Сеанс завершено. Увійдіть знову, щоб продовжити.',
    fieldErrors: {
      email: 'Введіть адресу ел. пошти.',
      passwordRequired: 'Введіть пароль.',
      password: (min: number, max: number) =>
        `Пароль має містити від ${formatNumber(min)} до ${formatNumber(max)} символів.`,
    },
    dev: {
      hint: 'Вхід під будь-якою ел. поштою без пароля, поки бекенд працює з DEV_AUTH=true.',
      submit: 'Увійти без пароля',
      unavailable: 'Бекенд працює без DEV_AUTH=true.',
    },
  },

  welcome: {
    title: (app: string) => `Вітаємо в ${app}`,
    intro: 'Кілька необов’язкових запитань. Відповіді можна змінити пізніше в профілі.',
    storageSpaces: 'Місця зберігання',
    storageSpacesHint: (fallback: string) =>
      `Зніміть позначки з тих, що не потрібні. «${fallback}» залишається завжди: туди переходять речі з вилученого місця.`,
    finish: 'Готово',
    finishing: 'Збереження…',
    skip: 'Пропустити',
  },

  changePassword: {
    title: 'Пароль',
    current: 'Поточний пароль',
    next: 'Новий пароль',
    submit: 'Змінити пароль',
    saving: 'Зміна…',
    changed: 'Пароль змінено. На інших пристроях виконано вихід.',
    incorrect: 'Поточний пароль неправильний.',
    sameAsCurrent: 'Виберіть пароль, відмінний від поточного.',
    currentRequired: 'Введіть поточний пароль.',
  },

  shopping: {
    title: 'Покупки',
    lists: 'Списки покупок',
    editLists: 'Редагувати списки покупок',
    listName: 'Назва списку',
    defaultListName: 'Мій список покупок',
    create: 'Створити',
    creating: 'Створення…',
    nameRequired: (max: number) => `Введіть назву до ${formatNumber(max)} символів.`,
    nameTaken: 'Список покупок із такою назвою вже є.',
    limitReached: (max: number) =>
      `У домогосподарстві може бути до ${formatNumber(max)} списків покупок.`,
    moreActions: 'Інші дії',
    refresh: 'Оновити',
    share: 'Поділитися списком',
    nothingToShare: 'У цьому списку більше нічого купувати.',
    copied: 'Список скопійовано. Вставте його в повідомлення.',
    shareFailed: 'Не вдалося поділитися списком.',
    shareLine: (name: string, amount: string) => `• ${name} — ${amount}`,
    noLists: 'Списків покупок поки немає.',
    createFirst: 'Створити список покупок',
    emptyList: (list: string) => `У списку «${list}» поки нічого немає.`,
    emptyHint: 'У розділі «Зберігання» виберіть предмети або відкрийте один і додайте до списку.',
    toBuy: (count: number) => plural(count, { other: 'Купити: #' }),
    inCart: 'У кошику',
    left: (count: number) => plural(count, { other: 'залишилося: #' }),
    noneLeft: 'не залишилося',
    increase: (name: string) => `Купити більше: «${name}»`,
    decrease: (name: string) => `Купити менше: «${name}»`,
    remove: (name: string) => `Прибрати «${name}» зі списку`,
    quantity: (name: string) => `Скільки купити: «${name}»`,
    markBought: (count: number) => plural(count, { other: 'Куплено: #' }),
    markingBought: 'Позначаємо…',
    markBoughtHint: 'Куплене повернеться на свої місця зберігання й зникне зі списку.',
    markedBought: (count: number) =>
      plural(count, {
        one: '# предмет знову на місці.',
        few: '# предмети знову на місці.',
        many: '# предметів знову на місці.',
        other: '# предмета знову на місці.',
      }),
    changedElsewhere: 'Хтось змінив цей список. Перевірте його й позначте куплене ще раз.',
  },

  shoppingListEditor: {
    title: 'Редагувати списки покупок',
    name: 'Назва списку покупок',
    newPlaceholder: 'Назва нового списку',
    unnamed: 'Новий список',
    add: 'Додати список',
    empty: 'Списків покупок поки немає.',
    limitReached: (max: number) =>
      `У домогосподарстві може бути до ${formatNumber(max)} списків покупок разом з архівними.`,
    archive: (name: string) => `Архівувати «${name}»`,
    unarchive: (name: string) => `Відновити «${name}»`,
    archivedHeading: 'Архів',
    archivedHint: 'Приховані, і до них нічого не додається, доки їх не відновлять.',
    remove: (name: string) => `Видалити «${name}»`,
    restore: (name: string) => `Залишити «${name}»`,
    deletedOnSave: (count: number) =>
      count === 0
        ? 'Буде видалено після збереження.'
        : plural(count, {
            one: 'Буде видалено після збереження разом із # предметом.',
            other: 'Буде видалено після збереження разом із # предметами.',
          }),
    nameRequired: 'Введіть назву.',
    nameTaken: 'Інший список покупок уже має таку назву.',
    save: 'Зберегти',
    saving: 'Збереження…',
    saveFailed: 'Не вдалося зберегти списки покупок.',
    changedElsewhere:
      'Хтось інший змінив списки покупок, поки ви редагували. Їхні зміни вже в списку: перевірте його та збережіть знову.',
  },

  order: {
    demoStore: 'Демо-магазин',
    atbStore: 'АТБ',
    chooseStore: 'Інтернет-магазин',
    storeSheetTitle: (list: string) => `Звідки замовляти «${list}»`,
    storeSheetHint:
      'Тоді будь-хто в домогосподарстві зможе за кілька дотиків замовити там усе, що ще треба купити.',
    noStore: 'Без магазину',
    noStoreHint: 'Купувати за цим списком самостійно',
    current: 'Обрано',
    storeSaved: (store: string, list: string) => `Магазин для «${list}»: ${store}.`,
    storeCleared: (list: string) => `Список «${list}» тепер без магазину.`,
    orderFrom: (store: string) => `Замовити: ${store}`,
    title: (store: string) => `Замовлення: ${store}`,
    loading: 'Шукаємо все в магазині…',
    offline: 'Для замовлення потрібен зв’язок. Спробуйте знову, щойно будете онлайн.',
    nothingToOrder: 'У цьому списку більше нічого купувати.',
    intro:
      'Кожну позицію, яку ще треба купити, зіставлено з товаром магазину. Перевірте їх, замініть будь-який і зніміть позначку з того, що купите деінде.',
    onList: (amount: string) => `${amount} у списку`,
    remembered: 'Як минулого разу',
    noMatch: (store: string) => `У магазині ${store} нічого не знайдено.`,
    choose: 'Обрати товар',
    change: 'Замінити',
    include: (name: string) => `Замовити «${name}»`,
    outOfStock: 'Немає в наявності',
    pickAnother: 'Більше недоступний: оберіть інший товар.',
    packages: (name: string) => `Скільки упаковок «${name}»`,
    morePackages: (name: string) => `На одну упаковку «${name}» більше`,
    fewerPackages: (name: string) => `На одну упаковку «${name}» менше`,
    each: (price: string) => `по ${price}`,
    comment: 'Примітка для магазину',
    commentHint: 'Куди залишити замовлення або чим замінити те, чого не буде.',
    total: 'Разом',
    products: (count: number) =>
      plural(count, { one: '# товар', few: '# товари', many: '# товарів', other: '# товару' }),
    place: (total: string) => `Замовити на ${total}`,
    placeShort: 'Замовити',
    placing: 'Надсилаємо замовлення…',
    nothingChosen: 'Позначте хоча б один товар для замовлення.',
    /** The order and the store's cart together fall short of its minimum order. */
    belowMinimum: (store: string, minimum: string, more: string) =>
      `${store} приймає замовлення від ${minimum} разом із тим, що вже є у вашому кошику ${store}. Додайте ще на ${more} — тут або на сайті ${store}, інакше оформити замовлення там не вийде.`,
    pickerTitle: (name: string) => `Товар для «${name}»`,
    search: 'Пошук у магазині',
    searching: 'Шукаємо…',
    noResults: 'Нічого не знайдено. Спробуйте інші слова.',
    placed: 'Замовлення оформлено',
    placedNumber: (store: string, number: string) =>
      `Магазин ${store} прийняв ваше замовлення №\u00A0${number}.`,
    placedCart:
      'Замовлене тепер у кошику. Коли його привезуть, натисніть «Куплено», і все повернеться до місць зберігання.',
    viewAtStore: 'Переглянути в магазині',
    done: 'Готово',
    lastOrder: (date: string, number: string) => `Останнє замовлення: ${date}, №\u00A0${number}`,
    lastCart: (date: string) => `Востаннє покладено в кошик магазину: ${date}`,
    signIn: {
      title: (store: string) => `Вхід в ${store}`,
      intro: (store: string) =>
        `${store} приймає замовлення у ваш власний акаунт. Увійдіть за номером телефону: ${store} надішле код в SMS, пароль не потрібен.`,
      privacy:
        'Номер телефону не зберігається. Вхід зберігається зашифрованим, і вийти можна будь-коли в меню «Інтернет-магазин».',
      phone: 'Номер телефону',
      phoneHint: 'Український мобільний номер',
      phoneInvalid: 'Введіть український мобільний номер: +380 і дев’ять цифр.',
      sendCode: 'Надіслати код',
      sending: 'Запитуємо код…',
      codeSent: (phone: string) => `SMS з кодом надходить на ${phone}.`,
      code: 'Код з SMS',
      codeInvalid: 'Введіть цифри з SMS.',
      confirm: 'Увійти',
      confirming: 'Входимо…',
      otherPhone: 'Інший номер',
    },
    account: {
      signedInAs: (label: string) => `Вхід: ${label}`,
      signOut: (store: string) => `Вийти з ${store}`,
      signedOut: (store: string) => `Ви вийшли з ${store}.`,
    },
    inCart: {
      title: (store: string) => `У кошику ${store}`,
      text: (store: string) =>
        `Завершіть замовлення на сайті ${store}: оберіть доставку й оплату при отриманні.`,
      open: (store: string) => `Відкрити кошик ${store}`,
    },
    errors: {
      accountRequired: 'Увійдіть у магазин знову, щоб замовити.',
      wrongCode: 'Код не підійшов. Перевірте його й спробуйте ще раз.',
      signInExpired: 'Час на вхід минув. Запитайте новий код.',
      storeChanged:
        'Цей список тепер замовляється в іншому магазині або взагалі без магазину. Відкрийте форму замовлення знову.',
      listChanged: 'Тим часом список змінився. Відкрийте форму замовлення знову.',
      unavailable: 'Деякі товари більше недоступні. Оберіть інші замість позначених.',
      rejected: (reason: string) =>
        reason === '' ? 'Магазин відхилив замовлення.' : `Магазин відхилив замовлення: ${reason}`,
      unreachable: 'Магазин зараз не відповідає. Спробуйте трохи згодом.',
      tooMany: 'Забагато запитів до магазину. Зачекайте хвилину й спробуйте знову.',
    },
  },

  data: {
    title: 'Дані',
    import: 'Імпорт',
    importHint: 'Додати предмети з резервної копії або з іншого застосунку',
    export: 'Експорт',
    exportHint: 'Зберегти місця зберігання й усе, що в них, у файл Excel',
    exporting: 'Готуємо файл…',
    exported: 'Файл збережено в завантаження.',
    exportFailed: 'Не вдалося експортувати запаси.',
    importFrom: 'Імпорт з',
    sources: {
      'pantry-pal': {
        name: 'Резервна копія Pantry Pal',
        hint: 'Файл, збережений через «Експорт»',
        steps: [
          'У Pantry Pal відкрийте «Дані» в меню ⋮ і виберіть «Експорт».',
          'Перенесіть збережений файл .xlsx на цей пристрій.',
          'Виберіть його нижче.',
        ],
        note: 'Нічого не замінюється: те, що вже є, лишається як є, а предмети, видалені після копії, повертаються.',
      },
      'kitchen-pal': {
        name: 'KitchenPal',
        hint: 'Файл Excel, який експортує KitchenPal',
        steps: [
          'У KitchenPal експортуйте інвентар комори у файл Excel.',
          'Перенесіть файл .xlsx на цей пристрій.',
          'Виберіть його нижче.',
        ],
        note: 'Нічого не замінюється: усе додається до того, що у вас є, тож файл, імпортований двічі, додає все двічі.',
      },
    },
    chooseFile: 'Вибрати файл',
    fileHint: 'Файл Excel (.xlsx)',
    fileSize: (kilobytes: number) => `${formatNumber(kilobytes)}\u00A0КБ`,
    submit: 'Імпортувати',
    submitting: 'Імпортуємо…',
    done: 'Готово',
    summary: {
      title: 'Імпорт завершено',
      createdItems: 'Нові предмети',
      updatedItems: 'Поповнені предмети',
      restoredItems: 'Відновлені предмети',
      unchangedItems: 'Уже були на місці',
      addedUnits: 'Додано штук',
      nothingNew: 'Нічого нового: усе з файлу вже є.',
      newLocations: (names: readonly string[]) =>
        `${plural(names.length, {
          one: 'Нове місце зберігання:',
          few: 'Нові місця зберігання:',
          many: 'Нові місця зберігання:',
          other: 'Нові місця зберігання:',
        })} ${formatList(names.map((name) => `«${name}»`))}`,
      capped: (max: number) => `Предмет вміщує до ${formatNumber(max)} штук, тож решту не додано:`,
      cappedItem: (name: string, count: number) => `«${name}»: ${formatNumber(count)}`,
      skipped: (count: number) =>
        plural(count, {
          one: 'Пропущено # рядок',
          few: 'Пропущено # рядки',
          many: 'Пропущено # рядків',
          other: 'Пропущено # рядка',
        }),
      skippedRow: (sheet: string, row: number, name: string | null, reason: string) =>
        `${sheet}, рядок ${formatNumber(row)}${name === null ? '' : ` («${name}»)`}: ${reason}`,
      reasons: {
        'no-name': 'немає назви',
        'no-quantity': 'немає кількості',
        'nothing-left': 'нічого не лишилося',
        'unknown-item': 'вказано предмет, якого немає у файлі',
        'invalid-value': 'значення, яке не вдалося прочитати',
      },
    },
    errors: {
      notAWorkbook: 'Це не файл Excel (.xlsx). Виберіть файл, який експортував застосунок.',
      wrongFormat: {
        'pantry-pal': 'Це не резервна копія Pantry Pal, або її зробила новіша версія Pantry Pal.',
        'kitchen-pal': 'Це не експорт KitchenPal: у ньому немає стовпців Product і Pieces.',
      },
      tooManyRows: (max: number) =>
        `У файлі понад ${formatNumber(max)} рядків — більше, ніж приймає один імпорт.`,
      tooLarge: (megabytes: number) =>
        `Файл завеликий: імпорт приймає до ${formatNumber(megabytes)}\u00A0МБ.`,
    },
  },

  assistant: {
    open: 'Розповісти помічнику',
    title: 'Помічник',
    intro:
      'Напишіть своїми словами, що ви використали, купили чи поклали на місце. Перед збереженням ви побачите кожну зміну.',
    placeholder: 'На кухні в мене лишилося 3 пачки макаронів і ще одна наполовину використана',
    length: (used: number, max: number) => `${formatNumber(used)} / ${formatNumber(max)}`,
    interpret: 'Показати зміни',
    interpreting: 'Читаємо…',
    offline:
      'Помічнику потрібен зв’язок. Написане залишиться тут, доки ви не повернетеся в мережу.',
    editText: 'Змінити текст',
    preview: 'Позначте зміни, які треба внести',
    nothingFound: 'У цьому тексті не сказано, що змінити.',
    unresolved: 'Не зрозуміло',
    unresolvedReason: 'Не вдалося зіставити це ні з чим у ваших запасах.',
    apply: (count: number) =>
      plural(count, {
        one: 'Застосувати # зміну',
        few: 'Застосувати # зміни',
        many: 'Застосувати # змін',
        other: 'Застосувати # зміни',
      }),
    applyShort: 'Застосувати',
    applying: 'Застосовуємо…',
    applied: (count: number) =>
      plural(count, {
        one: 'Застосовано # зміну.',
        few: 'Застосовано # зміни.',
        many: 'Застосовано # змін.',
        other: 'Застосовано # зміни.',
      }),
    someItem: 'предмет',
    quoted: (text: string) => `«${text}»`,
    actions: {
      addItem: (name: string, space: string) => `Додати «${name}» → ${space}`,
      addUnits: (name: string) => `Ще «${name}»`,
      setQuantity: (name: string, amount: string) => `«${name}»: тепер ${amount}`,
      useUp: (name: string) => `Використано: «${name}»`,
      discard: (name: string) => `Викинуто: «${name}»`,
      updateUnit: (name: string) => `«${name}», одна штука`,
      moveItem: (name: string, space: string) => `Перекласти «${name}» → ${space}`,
      addToList: (name: string, list: string) => `Додати «${name}» до списку «${list}»`,
      checkEntry: (name: string) => `У кошику: «${name}»`,
      uncheckEntry: (name: string) => `Знову купити: «${name}»`,
      buyEntry: (name: string) => `Куплено: «${name}»`,
      removeEntry: (name: string, list: string) => `Прибрати «${name}» зі списку «${list}»`,
    },
    details: {
      all: 'усе',
      some: (count: number, of: number) => `${formatNumber(count)} з ${formatNumber(of)}`,
      opened: (date: string) => `відкрито ${date}`,
      left: (percent: string) => `лишилося ${percent}`,
      expires: (date: string) => `придатний до ${date}`,
      newItem: 'новий',
      toBuy: (amount: string) => `купити ${amount}`,
      restocked: (amount: string) => `${amount} повернеться на полицю`,
    },
    errors: {
      unavailable: 'На цьому сервері помічник недоступний.',
      tooMany: 'Забагато запитів поспіль. Зачекайте хвилину й спробуйте знову.',
      unreadable: 'Помічник не зміг розібрати цей текст. Спробуйте сформулювати інакше.',
      busy: 'Помічник зайнятий. Спробуйте трохи згодом.',
    },
  },

  connect: {
    heading: 'Підключення асистента',
    title: (client: string) => `Підключити «${client}»?`,
    access: (client: string) =>
      `«${client}» зможе бачити й змінювати все у ваших господарствах: місця зберігання, предмети та списки покупок — від вашого імені.`,
    redirect: (host: string) => `Відповідь піде на ${host}.`,
    revoke: 'Відключити його можна будь-коли в профілі.',
    allow: 'Дозволити',
    allowing: 'Підключаємо…',
    deny: 'Відмовити',
    leaving: 'Повертаємося до асистента…',
    expired: 'Цей запит минув або на нього вже відповіли. Почніть підключення знову з асистента.',
    incomplete: 'Посилання неповне. Почніть підключення знову з асистента.',
    backToApp: 'Повернутися до Pantry Pal',
  },

  connections: {
    title: 'Підключені асистенти',
    intro:
      'Розкажіть Claude, ChatGPT чи іншому асистенту, що ви використали або купили, — і він оновить ваші запаси. У його налаштуваннях додайте власний конектор із цією адресою:',
    copy: 'Копіювати',
    copied: 'Скопійовано',
    none: 'Поки що жоден асистент не підключений.',
    since: (date: string) => `Підключено ${date}`,
    lastUsed: (date: string) => `востаннє ${date}`,
    disconnect: 'Відключити',
    disconnecting: 'Відключаємо…',
    loadFailed: 'Не вдалося завантажити підключених асистентів.',
  },

  notifications: {
    title: 'Сповіщення',
    intro:
      'Дізнавайтеся про запаси на цьому пристрої, навіть коли застосунок закрито. Кожен пристрій має власні перемикачі.',
    loadFailed: 'Не вдалося завантажити налаштування сповіщень.',
    unsupported: 'Цей браузер не може показувати сповіщення від Pantry Pal.',
    needsInstall:
      'На iPhone чи iPad спершу додайте Pantry Pal на початковий екран («Поділитися», потім «На початковий екран») і ввімкніть сповіщення звідти.',
    blocked:
      'Сповіщення для цього сайту заблоковано. Дозвольте їх у налаштуваннях сайту в браузері й поверніться сюди.',
    turnOn: 'Увімкнути сповіщення',
    turningOn: 'Вмикаємо…',
    notAllowed: 'Сповіщення не дозволено, тож нічого не змінилося.',
    turnOnFailed: 'Не вдалося ввімкнути сповіщення. Спробуйте ще раз.',
    saveFailed: 'Не вдалося зберегти зміну. Спробуйте ще раз.',
    topicsLegend: 'Повідомляти про',
    topics: {
      expiry: {
        label: 'Останній день, щоб щось використати',
        hint: (time: string) => `О ${time}: усе, у чого сьогодні останній день.`,
      },
      'list-added': {
        label: 'Нове у списку покупок',
        hint: 'Що додає інший учасник або що в нього закінчилося.',
      },
      'list-bought': {
        label: 'Покупки',
        hint: 'Коли інший учасник позначає куплене зі списку.',
      },
      members: {
        label: 'Учасники домогосподарства',
        hint: 'Хтось приєднується до вашого домогосподарства або додає вас до свого.',
      },
    },
    sendTest: 'Надіслати тестове',
    sendingTest: 'Надсилаємо…',
    testSent: 'Надіслано. Воно має з’явитися за мить.',
    testFailed: 'Не вдалося надіслати тестове сповіщення. Спробуйте пізніше.',
    turnOff: 'Вимкнути на цьому пристрої',
    turningOff: 'Вимикаємо…',
  },

  recipes: {
    title: 'Рецепти',
    tabs: 'Списки рецептів',
    favourites: 'Обране',
    recommendations: 'Рекомендації',
    cookable: 'З того, що є',
    add: 'Додати за посиланням',
    loadFailed: 'Не вдалося завантажити рецепти.',
    retry: 'Спробувати ще',
    noFavourites: 'В обраному поки порожньо',
    noFavouritesHint:
      'Додайте рецепт за посиланням із кулінарного сайту або збережіть рекомендацію.',
    noRecommendations: 'Рекомендацій поки немає',
    noCookable: 'Поки нічого приготувати з того, що є',
    noCookableHint:
      'Рецепти з’являться тут, коли в продуктів буде вказано інгредієнт: виберіть його в картці продукту.',
    servings: (servings: string) => `Порцій: ${servings}`,
    ingredientCount: (count: number) =>
      plural(count, {
        one: '# інгредієнт',
        few: '# інгредієнти',
        many: '# інгредієнтів',
        other: '# інгредієнта',
      }),
    ingredients: 'Інгредієнти',
    inStock: (have: number, total: number) =>
      `Є вдома: ${formatNumber(have)} з ${formatNumber(total)}`,
    haveIt: 'Є вдома',
    method: 'Приготування',
    cookware: 'Знадобиться',
    source: 'Оригінальний рецепт',
    writtenIn: (language: string) => `Мова оригіналу: ${language}`,
    save: 'До обраного',
    unsave: 'Прибрати з обраного',
    remove: 'Видалити рецепт',
    removeTitle: (title: string) => `Видалити «${title}»?`,
    removeConfirm: 'Видалити',
    back: 'До рецептів',
    notFound: 'Цього рецепта більше немає.',
    changeFailed: 'Не вдалося зберегти зміну. Спробуйте ще раз.',
    added: (title: string) => `«${title}» додано до обраного`,
    timeUnits: { min: 'хв', h: 'год' } as Record<string, string>,
    untagged: (count: number) =>
      plural(count, {
        one: '# продукт не каже, що це, тож рецепти його не враховують.',
        few: '# продукти не кажуть, що це, тож рецепти їх не враховують.',
        many: '# продуктів не кажуть, що це, тож рецепти їх не враховують.',
        other: '# продукту не кажуть, що це, тож рецепти їх не враховують.',
      }),
    tagItems: 'Визначити',
    tagging: 'Визначаємо…',
    tagged: (tagged: number, left: number) =>
      left === 0
        ? `Готово: визначено ${formatNumber(tagged)}.`
        : `Визначено ${formatNumber(tagged)}, ще ${formatNumber(left)} — виберіть інгредієнт у картці продукту.`,
    showUntagged: 'Показати',
    similar: 'є схоже',
    staple: 'завжди є',
    buyMissing: (count: number) => `Купити відсутнє (${formatNumber(count)})`,
    bought: (count: number, list: string) =>
      count === 0 ? `Уже в «${list}»` : `Додано до «${list}»: ${formatNumber(count)}`,
    missing: {
      open: (name: string) => `${name}: немає вдома`,
      title: (name: string) => name,
      haveIt: 'Є вдома',
      haveItHint: 'Виберіть продукт — і всі рецепти його враховуватимуть.',
      searching: 'Шукаємо на полицях…',
      noCandidates: 'Схожого на полицях немає.',
      otherItem: 'Інший продукт',
      addItem: 'Додати до запасів',
      addItemHint: (space: string) => `Одну штуку, у «${space}»`,
      buy: 'Купити',
      buyHint: 'Додати до списку покупок',
      staple: 'Завжди є',
      stapleHint: 'Для солі, перцю, олії: рецепти не вважатимуть це відсутнім.',
      tagged: (item: string, ingredient: string) => `«${item}» — тепер це ${ingredient}`,
      itemAdded: (name: string) => `«${name}» додано до запасів`,
      stapleAdded: (name: string) => `${name}: завжди є`,
      notStaple: 'Не завжди є',
      stapleRemoved: (name: string) => `${name} знову рахується за запасами`,
    },
    cook: {
      open: 'Приготовано',
      title: 'Що пішло з полиць?',
      intro: 'Позначене спишеться із запасів. Потім це можна скасувати.',
      servings: 'Порції',
      fewer: 'Менше порцій',
      more: 'Більше порцій',
      loading: 'Рахуємо…',
      nothing: 'Із запасів у цьому рецепті нічого немає.',
      apply: 'Списати',
      applying: 'Списуємо…',
      done: (title: string) => `Списано за рецептом «${title}»`,
      undo: 'Скасувати',
      undoing: 'Повертаємо…',
      undone: 'Повернено на полиці',
      undoPartly: (skipped: number) =>
        plural(skipped, {
          one: 'Повернено, крім # одиниці, зміненої відтоді',
          few: 'Повернено, крім # одиниць, змінених відтоді',
          many: 'Повернено, крім # одиниць, змінених відтоді',
          other: 'Повернено, крім # одиниці, зміненої відтоді',
        }),
      stale: 'Запаси змінилися — перевірте список ще раз.',
      usedUp: (count: number, unit: string) => `−${formatNumber(count)} ${unit}`,
      left: (percent: string) => `залишиться ${percent}`,
      from: (item: string) => `з «${item}»`,
      short: 'не вистачає',
      skip: {
        staple: 'завжди є',
        'not-at-home': 'немає вдома',
        unknown: 'не розпізнано',
        'no-amount': 'без кількості',
        'no-size': 'у продукту не вказано вагу чи об’єм',
        'other-measure': 'у рецепті й у продукту різні міри',
        negligible: 'надто мало',
      } as Record<string, string>,
    },
    import: {
      title: 'Додати рецепт',
      url: 'Посилання на рецепт',
      hint: 'Сторінка кулінарного сайту. Більшість сайтів розмічають рецепти для пошуковиків — такі сторінки можна додати.',
      submit: 'Додати',
      submitting: 'Додаємо…',
      errors: {
        invalidUrl: 'Введіть посилання, що починається з http:// або https://',
        blockedUrl: 'Цю адресу відкрити не можна.',
        unreachable: 'Сторінка не відкрилася. Перевірте посилання або спробуйте пізніше.',
        notAPage: 'Це посилання веде не на вебсторінку.',
        noRecipe: 'Рецепт не знайдено: сайт не розмічає свої рецепти.',
        tooMany: (max: number) => `В одному домі можна зберігати до ${formatNumber(max)} рецептів.`,
      },
    },
  },
} satisfies Messages;
