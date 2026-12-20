import { formatList, formatNumber, plural, type PluralForms } from '../format';
import type { Messages } from '../messages';

/*
 * Russian. Every key of the English catalog, checked by `satisfies Messages`.
 * Plurals take `one` (1, 21), `few` (2–4, 22–24), `many` (0, 5–20) and `other`
 * (fractions), as `Intl.PluralRules('ru')` picks them.
 *
 * Names the household typed are quoted «like this», so a sentence never has to
 * decline a word it did not write.
 */

function expiryDescription(days: number): string {
  if (days < 0) {
    return plural(-days, {
      one: 'Просрочено # день назад',
      few: 'Просрочено # дня назад',
      many: 'Просрочено # дней назад',
      other: 'Просрочено # дня назад',
    });
  }
  if (days === 0) return 'Истекает сегодня';
  return plural(days, {
    one: 'Истекает через # день',
    few: 'Истекает через # дня',
    many: 'Истекает через # дней',
    other: 'Истекает через # дня',
  });
}

const COUNT_NOUNS = new Map<string, PluralForms>([
  ['pcs', { other: 'шт.' }],
  ['bag', { one: 'пакет', few: 'пакета', many: 'пакетов', other: 'пакета' }],
  ['blister', { one: 'блистер', few: 'блистера', many: 'блистеров', other: 'блистера' }],
  ['bottle', { one: 'бутылка', few: 'бутылки', many: 'бутылок', other: 'бутылки' }],
  ['box', { one: 'коробка', few: 'коробки', many: 'коробок', other: 'коробки' }],
  ['can', { one: 'жестянка', few: 'жестянки', many: 'жестянок', other: 'жестянки' }],
  ['jar', { one: 'банка', few: 'банки', many: 'банок', other: 'банки' }],
  ['pack', { one: 'упаковка', few: 'упаковки', many: 'упаковок', other: 'упаковки' }],
  ['pill', { one: 'таблетка', few: 'таблетки', many: 'таблеток', other: 'таблетки' }],
  ['tube', { one: 'тюбик', few: 'тюбика', many: 'тюбиков', other: 'тюбика' }],
]);

/** Metric symbols only: imperial units keep their conventional English abbreviations. */
const UNIT_SYMBOLS = new Map<string, string>([
  ['g', 'г'],
  ['kg', 'кг'],
  ['ml', 'мл'],
  ['l', 'л'],
]);

const CATEGORY_NAMES = new Map<string, string>([
  ['produce', 'Овощи и фрукты'],
  ['dairy', 'Молочные продукты'],
  ['meat', 'Мясо'],
  ['fish', 'Рыба'],
  ['grains', 'Крупы и мучное'],
  ['canned', 'Консервы'],
  ['frozen', 'Замороженное'],
  ['spices', 'Специи'],
  ['beverages', 'Напитки'],
  ['medicine', 'Лекарства'],
  ['personal-care', 'Личная гигиена'],
  ['cleaning', 'Бытовая химия'],
  ['other', 'Другое'],
]);

const items = (count: number, before: string, after = ''): string =>
  plural(count, {
    one: `${before}# предмет${after}`,
    few: `${before}# предмета${after}`,
    many: `${before}# предметов${after}`,
    other: `${before}# предмета${after}`,
  });

export const ru = {
  app: {
    name: 'Pantry Pal',
  },

  nav: {
    label: 'Главное меню',
    storage: 'Хранение',
    shopping: 'Покупки',
    planner: 'Планировщик',
    profile: 'Профиль',
  },

  common: {
    cancel: 'Отмена',
    back: 'Назад',
    close: 'Закрыть',
    retry: 'Повторить',
    loading: 'Загрузка…',
    comingSoon: 'Скоро',
  },

  connection: {
    idle: 'Нет подключения',
    connecting: 'Подключение…',
    online: 'Онлайн',
    offline: 'Офлайн',
  },

  household: {
    defaultName: 'Дом',
  },

  errors: {
    loadFailed: 'Не удалось загрузить ваши запасы.',
    quantityNotSaved: 'Не удалось сохранить новое количество, поэтому показано сохранённое.',
    deleteFailed: (count: number) => items(count, 'Не удалось удалить ', '.'),
    moveFailed: (count: number) => items(count, 'Не удалось переместить ', '.'),
    unreachable: 'Не удалось связаться с сервером. Проверьте подключение и попробуйте снова.',
    changeRefused: (reason: string) => `Не удалось сохранить изменение: ${reason}`,
    itemGone: 'Этот предмет тем временем удалили.',
  },

  categories: {
    name: (code: string, label: string): string => CATEGORY_NAMES.get(code) ?? label,
  },

  storage: {
    title: 'Хранение',
    locations: 'Места хранения',
    search: 'Поиск предметов',
    searchPlaceholder: 'Поиск предметов',
    clearSearch: 'Очистить поиск',
    closeSearch: 'Закрыть поиск',
    moreActions: 'Другие действия',
    addItem: 'Добавить предмет',
    selectAll: 'Выбрать все',
    editLocations: 'Редактировать места хранения',
    refresh: 'Обновить',
    itemCount: (count: number) => items(count, ''),
    matchCount: (count: number) =>
      plural(count, {
        one: '# совпадение',
        few: '# совпадения',
        many: '# совпадений',
        other: '# совпадения',
      }),
    noMatches: (query: string, location: string) =>
      `В месте хранения «${location}» нет совпадений с «${query}».`,
    noLocations: 'В этом домохозяйстве ещё нет мест хранения.',
    fallbackLocation: 'Другое',
  },

  sort: {
    menu: 'Сортировка',
    current: (field: string) => `Сортировка: ${field}`,
    fields: {
      name: 'Название',
      expiry: 'Срок годности',
      quantity: 'Количество',
      size: 'Размер',
      added: 'Недавно добавленные',
    },
    ascending: 'По возрастанию',
    descending: 'По убыванию',
  },

  selection: {
    toolbar: 'Выбранные предметы',
    count: (count: number) => plural(count, { other: 'Выбрано: #' }),
    clear: 'Снять выделение',
    delete: 'Удалить выбранные',
    addToShoppingList: 'Добавить выбранные в список покупок',
    move: 'Переместить выбранные в другое место хранения',
  },

  item: {
    select: (name: string) => `Выбрать «${name}»`,
    expiryBadge: (days: number) => `${formatNumber(days)}\u00A0д`,
    expiryDescription,
    amount: (quantity: number, unit: string) => `${formatNumber(quantity)}\u00A0${unit}`,
    amountWithSize: (quantity: number, unit: string, size: number, sizeUnit: string) =>
      `${formatNumber(quantity)}\u00A0${unit} ×\u00A0${formatNumber(size)}\u00A0${sizeUnit}`,
    sizeWithCount: (quantity: number, size: number, sizeUnit: string) =>
      `${formatNumber(quantity)} ×\u00A0${formatNumber(size)}\u00A0${sizeUnit}`,
    quantity: (name: string) => `Количество: «${name}»`,
    increase: (name: string) => `Увеличить количество: «${name}»`,
    decrease: (name: string) => `Уменьшить количество: «${name}»`,
    remove: (name: string) => `Убрать «${name}»`,
  },

  removeSheet: {
    title: (name: string) => `Убрать «${name}»?`,
    usedIt: 'Уже использовано — добавить в список покупок',
    usedItOnList: (list: string) => `Уже использовано — добавить в «${list}»`,
    justDelete: 'Просто удалить',
  },

  addToList: {
    title: (count: number) => items(count, 'Куда добавить ', '?'),
    usedUpTitle: (name: string) => `Куда добавить «${name}»?`,
    usedUpHint: 'Когда закончится в следующий раз, его добавят туда автоматически.',
    alreadyOn: 'Уже в этом списке',
    someAlreadyOn: (count: number) => plural(count, { other: 'Уже в нём: #' }),
    newList: 'Новый список',
    added: (count: number, list: string) =>
      `${plural(count, {
        one: 'Добавлен # предмет',
        few: 'Добавлено # предмета',
        many: 'Добавлено # предметов',
        other: 'Добавлено # предмета',
      })} в «${list}».`,
    nothingAdded: (list: string) => `Уже в «${list}».`,
    usedUpAdded: (name: string, list: string) => `«${name}» — в списке «${list}».`,
  },

  deleteSheet: {
    title: (count: number) => items(count, 'Удалить ', '?'),
    confirm: 'Удалить',
  },

  moveSheet: {
    title: (count: number) => items(count, 'Куда переместить ', '?'),
  },

  locationEditor: {
    title: 'Редактировать места хранения',
    name: 'Название места хранения',
    newPlaceholder: 'Название нового места',
    unnamed: 'Новое место хранения',
    add: 'Добавить место хранения',
    limitReached: (max: number) =>
      `В домохозяйстве может быть до ${formatNumber(max)} мест хранения.`,
    remove: (name: string) => `Удалить «${name}»`,
    restore: (name: string) => `Оставить «${name}»`,
    deletedOnSave: 'Будет удалено при сохранении.',
    moveItemsTo: (count: number) =>
      items(count, 'Будет удалено при сохранении. Куда переместить ', ':'),
    nowhereToMove: (count: number) =>
      items(count, 'Нужно другое сохранённое место хранения, куда переместить ', '.'),
    nameRequired: 'Введите название.',
    nameTaken: 'Другое место хранения уже называется так.',
    fallbackHint:
      'Нельзя переименовать или удалить: сюда перемещаются предметы из удалённых мест хранения.',
    save: 'Сохранить',
    saving: 'Сохранение…',
    saveFailed: 'Не удалось сохранить места хранения.',
    changedElsewhere:
      'Кто-то другой изменил места хранения, пока вы редактировали. Их изменения уже в списке: проверьте его и сохраните снова.',
    reorder: (name: string) => `Изменить порядок: «${name}»`,
    sortable: 'можно переместить',
    dragInstructions:
      'Чтобы изменить порядок, нажмите Пробел или Enter на ручке, переместите строку клавишами со стрелками вверх и вниз, а затем снова нажмите Пробел или Enter. Esc отменяет перемещение.',
    pickedUp: (name: string, position: number, total: number) =>
      `Взято «${name}», позиция ${formatNumber(position)} из ${formatNumber(total)}.`,
    movedTo: (name: string, position: number, total: number) =>
      `«${name}» теперь на позиции ${formatNumber(position)} из ${formatNumber(total)}.`,
    dropped: (name: string, position: number, total: number) =>
      `«${name}» оставлено на позиции ${formatNumber(position)} из ${formatNumber(total)}.`,
    dropCancelled: (name: string) => `Перемещение отменено. «${name}» возвращено на место.`,
  },

  addItem: {
    title: 'Добавить предмет',
    submit: 'Добавить',
    submitting: 'Добавление…',
  },

  units: {
    countNoun: (code: string, count: number, label: string): string => {
      const forms = COUNT_NOUNS.get(code);
      return forms === undefined ? label : plural(count, forms);
    },
    symbol: (code: string, label: string): string => UNIT_SYMBOLS.get(code) ?? label,
    kinds: {
      mass: 'Вес',
      volume: 'Объём',
      count: 'Количество',
    },
  },

  itemForm: {
    name: 'Название',
    namePlaceholder: 'Молоко',
    location: 'Место хранения',
    category: 'Категория',
    edible: 'Съедобное',
    quantity: 'Количество',
    howMany: 'Сколько',
    decreaseQuantity: 'Уменьшить количество',
    increaseQuantity: 'Увеличить количество',
    unit: 'Единица',
    sizeValue: 'В одной единице',
    sizeHint: 'Необязательно: сколько вмещает одна единица, например 400 г.',
    sizeUnit: 'Единица содержимого',
    noSizeUnit: 'Без единицы',
    expires: 'Годен до',
    clearExpires: 'Очистить срок годности',
    opened: 'Вскрыто',
    openedToday: 'Сегодня',
    clearOpened: 'Очистить дату вскрытия',
    periodAfterOpening: 'Использовать в течение (дней после вскрытия)',
    shoppingList: 'Список покупок',
    shoppingListHint: 'Когда закончится, попадёт в этот список автоматически.',
    noShoppingList: 'Нет',
    archivedList: (name: string) => `«${name}» (в архиве)`,
    notes: 'Заметки',
    conflict: (fields: string) =>
      `Кто-то другой изменил поля (${fields}), пока вы редактировали. При сохранении останутся ваши значения.`,
  },

  fieldErrors: {
    generic: 'Проверьте это значение.',
    name: 'Введите название.',
    locationId: 'Выберите место хранения.',
    category: 'Выберите категорию.',
    quantity: (min: number, max: number) =>
      `Введите целое число от ${formatNumber(min)} до ${formatNumber(max)}.`,
    unit: 'Выберите единицу.',
    sizeValue: (max: number, decimals: number) =>
      `Введите число больше 0 и не больше ${formatNumber(max)}, не более ${formatNumber(decimals)} знаков после запятой.`,
    sizeUnit: 'Выберите единицу.',
    sizeUnitRequired: 'Выберите единицу содержимого.',
    sizeValueRequired: 'Введите содержимое или очистите его единицу.',
    date: 'Введите корректную дату.',
    openedInFuture: 'Дата вскрытия не может быть в будущем.',
    periodAfterOpeningDays: (max: number) =>
      `Введите целое число дней от 1 до ${formatNumber(max)}.`,
    notes: (max: number) => `Заметки могут содержать до ${formatNumber(max)} символов.`,
    defaultShoppingListId: 'Выберите список покупок.',
    fillPercent: 'Укажите, сколько осталось.',
  },

  itemDetails: {
    edit: 'Изменить',
    editTitle: 'Редактирование',
    save: 'Сохранить',
    saving: 'Сохранение…',
    details: 'Подробности',
    quantity: 'Количество',
    expiry: 'Срок годности',
    noExpiry: 'Без срока годности',
    notes: 'Заметки',
    added: 'Добавлено',
    updated: 'Обновлено',
    remove: 'Убрать предмет',
    shopping: 'Покупки',
    defaultList: (list: string) => `Когда закончится, попадёт в список «${list}».`,
    noDefaultList: 'Когда закончится, сам ни в какой список не попадёт.',
    defaultListArchived: (list: string) =>
      `Когда закончится, ни в какой список не попадёт, пока «${list}» в архиве.`,
    onLists: (lists: string) => `Сейчас в списках: ${lists}.`,
    addToList: 'Добавить в список покупок',
  },
  subItems: {
    group: (amount: string, state: string) => `${amount} · ${state}`,
    unopened: 'Не вскрыто',
    opened: (date: string) => `Вскрыто ${date}`,
    left: (percent: string) => `Осталось ${percent}`,
    goodUntil: (date: string) => `Использовать до ${date}`,
    addMore: 'Добавить ещё',
    // «1 из 3» rather than a numeral that would have to agree with the unit's noun.
    openToday: (count: number) =>
      count === 1 ? 'Вскрыть сегодня' : `Вскрыть 1 из ${formatNumber(count)} сегодня`,
    howMuchLeft: 'Сколько осталось',
    opensToday: (full: string) => `Меньше ${full} — значит, вскрыто сегодня.`,
    changeDates: 'Изменить даты',
    usedUp: (count: number) =>
      count === 1 ? 'Использовано' : `Использовано 1 из ${formatNumber(count)}`,
    threwOut: (count: number) =>
      count === 1 ? 'Выброшено' : `Выброшено 1 из ${formatNumber(count)}`,
    deleteOne: (count: number) => (count === 1 ? 'Удалить' : `Удалить 1 из ${formatNumber(count)}`),
    deleteHint: 'Добавлено по ошибке',
    addTitle: 'Добавить ещё',
    add: 'Добавить',
    changeTitle: 'Изменить даты',
    applyTo: 'Применить к',
    outOf: (total: number) => `Сколько из ${formatNumber(total)} в этой строке`,
  },

  discardSheet: {
    title: 'Отменить изменения?',
    discard: 'Не сохранять',
    keepEditing: 'Продолжить редактирование',
  },

  profile: {
    title: 'Профиль',
    email: 'Эл. почта',
    household: 'Домохозяйство',
    language: 'Язык',
    languageHint: 'Страница перезагрузится на выбранном языке.',
    languageFailed: 'Не удалось сменить язык.',
  },

  details: {
    title: 'Данные',
    name: 'Имя',
    nameHint: 'Его видят люди, с которыми у вас общее домохозяйство.',
    birthDate: 'Дата рождения',
    birthDateHint: 'Её видите только вы.',
    clearBirthDate: 'Очистить дату рождения',
    units: 'Единицы измерения',
    unitSystems: {
      metric: { name: 'Метрическая', examples: 'г, кг, мл, л' },
      imperial: { name: 'Имперская', examples: 'oz, lb, fl oz, cup' },
    },
    householdName: 'Название домохозяйства',
    save: 'Сохранить изменения',
    saving: 'Сохранение…',
    saved: 'Данные сохранены.',
    fieldErrors: {
      displayName: (max: number) => `Введите имя длиной до ${formatNumber(max)} символов.`,
      birthDate: (fromYear: string) => `Введите дату с ${fromYear} года по сегодняшний день.`,
      householdName: (max: number) => `Введите название длиной до ${formatNumber(max)} символов.`,
    },
  },

  auth: {
    signInTitle: 'Вход',
    signUpTitle: 'Создание учётной записи',
    step: (current: number, total: number) =>
      `Шаг ${formatNumber(current)} из ${formatNumber(total)}`,
    email: 'Эл. почта',
    password: 'Пароль',
    passwordHint: (min: number) =>
      plural(min, {
        one: 'Не менее # символа.',
        few: 'Не менее # символов.',
        many: 'Не менее # символов.',
        other: 'Не менее # символа.',
      }),
    continueWithGoogle: 'Продолжить с Google',
    continueWithEmail: 'Продолжить с эл. почтой',
    otherMethods: 'Другие способы входа',
    otherSignUpMethods: 'Другие способы регистрации',
    continue: 'Продолжить',
    changeEmail: 'Изменить эл. почту',
    signIn: 'Войти',
    signingIn: 'Вход…',
    signUp: 'Создать учётную запись',
    signingUp: 'Создание учётной записи…',
    noAccount: 'Ещё нет учётной записи?',
    toSignUp: 'Создайте её',
    haveAccount: 'Уже есть учётная запись?',
    toSignIn: 'Войдите',
    signOut: 'Выйти',
    signingOut: 'Выход…',
    invalidCredentials: 'Неверная эл. почта или пароль.',
    emailTaken: 'Учётная запись с этой эл. почтой уже существует.',
    tooManyAttempts: 'Слишком много попыток. Подождите минуту и попробуйте снова.',
    offline: 'Не удалось связаться с сервером. Проверьте подключение и попробуйте снова.',
    failed: 'Что-то пошло не так. Попробуйте снова.',
    sessionEnded: 'Сеанс завершён. Войдите снова, чтобы продолжить.',
    fieldErrors: {
      email: 'Введите адрес эл. почты.',
      passwordRequired: 'Введите пароль.',
      password: (min: number, max: number) =>
        `Пароль должен содержать от ${formatNumber(min)} до ${formatNumber(max)} символов.`,
    },
    dev: {
      hint: 'Вход под любой эл. почтой без пароля, пока бэкенд работает с DEV_AUTH=true.',
      submit: 'Войти без пароля',
      unavailable: 'Бэкенд работает без DEV_AUTH=true.',
    },
  },

  welcome: {
    title: (app: string) => `Добро пожаловать в ${app}`,
    intro: 'Несколько необязательных вопросов. Ответы можно изменить позже в профиле.',
    storageSpaces: 'Места хранения',
    storageSpacesHint: (fallback: string) =>
      `Снимите отметки с ненужных. «${fallback}» остаётся всегда: туда переходят вещи из удалённого места.`,
    finish: 'Готово',
    finishing: 'Сохранение…',
    skip: 'Пропустить',
  },

  changePassword: {
    title: 'Пароль',
    current: 'Текущий пароль',
    next: 'Новый пароль',
    submit: 'Сменить пароль',
    saving: 'Смена…',
    changed: 'Пароль изменён. На других устройствах выполнен выход.',
    incorrect: 'Текущий пароль неверен.',
    sameAsCurrent: 'Выберите пароль, отличный от текущего.',
    currentRequired: 'Введите текущий пароль.',
  },

  shopping: {
    title: 'Покупки',
    lists: 'Списки покупок',
    editLists: 'Редактировать списки покупок',
    listName: 'Название списка',
    defaultListName: 'Мой список покупок',
    create: 'Создать',
    creating: 'Создание…',
    nameRequired: (max: number) => `Введите название длиной до ${formatNumber(max)} символов.`,
    nameTaken: 'Список покупок с таким названием уже есть.',
    limitReached: (max: number) =>
      `В домохозяйстве может быть до ${formatNumber(max)} списков покупок.`,
    moreActions: 'Другие действия',
    refresh: 'Обновить',
    share: 'Поделиться списком',
    nothingToShare: 'В этом списке больше нечего покупать.',
    copied: 'Список скопирован. Вставьте его в сообщение.',
    shareFailed: 'Не удалось поделиться списком.',
    shareLine: (name: string, amount: string) => `• ${name} — ${amount}`,
    noLists: 'Списков покупок пока нет.',
    createFirst: 'Создать список покупок',
    emptyList: (list: string) => `В списке «${list}» пока ничего нет.`,
    emptyHint: 'В разделе «Хранение» выберите предметы или откройте один и добавьте его в список.',
    toBuy: (count: number) => plural(count, { other: 'Купить: #' }),
    inCart: 'В корзине',
    left: (count: number) => plural(count, { other: 'осталось: #' }),
    noneLeft: 'не осталось',
    increase: (name: string) => `Купить больше: «${name}»`,
    decrease: (name: string) => `Купить меньше: «${name}»`,
    remove: (name: string) => `Убрать «${name}» из списка`,
    quantity: (name: string) => `Сколько купить: «${name}»`,
    markBought: (count: number) => plural(count, { other: 'Куплено: #' }),
    markingBought: 'Отмечаем…',
    markBoughtHint: 'Купленное вернётся на свои места хранения и исчезнет из списка.',
    markedBought: (count: number) =>
      plural(count, {
        one: '# предмет снова на месте.',
        few: '# предмета снова на месте.',
        many: '# предметов снова на месте.',
        other: '# предмета снова на месте.',
      }),
    changedElsewhere: 'Кто-то изменил этот список. Проверьте его и отметьте купленное ещё раз.',
  },

  shoppingListEditor: {
    title: 'Редактировать списки покупок',
    name: 'Название списка покупок',
    newPlaceholder: 'Название нового списка',
    unnamed: 'Новый список',
    add: 'Добавить список',
    empty: 'Списков покупок пока нет.',
    limitReached: (max: number) =>
      `В домохозяйстве может быть до ${formatNumber(max)} списков покупок вместе с архивными.`,
    archive: (name: string) => `Архивировать «${name}»`,
    unarchive: (name: string) => `Восстановить «${name}»`,
    archivedHeading: 'Архив',
    archivedHint: 'Скрыты, и в них ничего не добавляется, пока их не восстановят.',
    remove: (name: string) => `Удалить «${name}»`,
    restore: (name: string) => `Оставить «${name}»`,
    deletedOnSave: (count: number) =>
      count === 0
        ? 'Будет удалён при сохранении.'
        : plural(count, {
            one: 'Будет удалён при сохранении вместе с # предметом.',
            other: 'Будет удалён при сохранении вместе с # предметами.',
          }),
    nameRequired: 'Введите название.',
    nameTaken: 'Другой список покупок уже называется так.',
    save: 'Сохранить',
    saving: 'Сохранение…',
    saveFailed: 'Не удалось сохранить списки покупок.',
    changedElsewhere:
      'Кто-то другой изменил списки покупок, пока вы редактировали. Их изменения уже в списке: проверьте его и сохраните снова.',
  },

  order: {
    demoStore: 'Демо-магазин',
    chooseStore: 'Интернет-магазин',
    storeSheetTitle: (list: string) => `Откуда заказывать «${list}»`,
    storeSheetHint:
      'Тогда любой в домохозяйстве сможет в пару касаний заказать там всё, что ещё нужно купить.',
    noStore: 'Без магазина',
    noStoreHint: 'Покупать по этому списку самостоятельно',
    current: 'Выбран',
    storeSaved: (store: string, list: string) => `Магазин для «${list}»: ${store}.`,
    storeCleared: (list: string) => `Список «${list}» теперь без магазина.`,
    orderFrom: (store: string) => `Заказать: ${store}`,
    title: (store: string) => `Заказ: ${store}`,
    loading: 'Ищем всё в магазине…',
    offline: 'Для заказа нужна связь. Попробуйте снова, как только будете в сети.',
    nothingToOrder: 'В этом списке больше нечего покупать.',
    intro:
      'Каждая позиция, которую ещё нужно купить, сопоставлена с товаром магазина. Проверьте их, замените любой и снимите отметку с того, что купите в другом месте.',
    onList: (amount: string) => `${amount} в списке`,
    remembered: 'Как в прошлый раз',
    noMatch: (store: string) => `В магазине ${store} ничего не нашлось.`,
    choose: 'Выбрать товар',
    change: 'Заменить',
    include: (name: string) => `Заказать «${name}»`,
    outOfStock: 'Нет в наличии',
    pickAnother: 'Больше недоступен: выберите другой товар.',
    packages: (name: string) => `Сколько упаковок «${name}»`,
    morePackages: (name: string) => `На одну упаковку «${name}» больше`,
    fewerPackages: (name: string) => `На одну упаковку «${name}» меньше`,
    each: (price: string) => `по ${price}`,
    comment: 'Комментарий для магазина',
    commentHint: 'Куда оставить заказ или чем заменить то, чего не будет.',
    total: 'Итого',
    products: (count: number) =>
      plural(count, { one: '# товар', few: '# товара', many: '# товаров', other: '# товара' }),
    place: (total: string) => `Заказать на ${total}`,
    placeShort: 'Заказать',
    placing: 'Отправляем заказ…',
    nothingChosen: 'Отметьте хотя бы один товар для заказа.',
    pickerTitle: (name: string) => `Товар для «${name}»`,
    search: 'Поиск в магазине',
    searching: 'Ищем…',
    noResults: 'Ничего не нашлось. Попробуйте другие слова.',
    placed: 'Заказ оформлен',
    placedNumber: (store: string, number: string) =>
      `Магазин ${store} принял ваш заказ №\u00A0${number}.`,
    placedCart:
      'Заказанное теперь в корзине. Когда его привезут, нажмите «Куплено», и всё вернётся на места хранения.',
    viewAtStore: 'Посмотреть в магазине',
    done: 'Готово',
    lastOrder: (date: string, number: string) => `Последний заказ: ${date}, №\u00A0${number}`,
    errors: {
      storeChanged:
        'Этот список теперь заказывается в другом магазине или вообще без магазина. Откройте форму заказа снова.',
      listChanged: 'Тем временем список изменился. Откройте форму заказа снова.',
      unavailable: 'Некоторые товары больше недоступны. Выберите другие вместо отмеченных.',
      rejected: (reason: string) =>
        reason === '' ? 'Магазин отклонил заказ.' : `Магазин отклонил заказ: ${reason}`,
      unreachable: 'Магазин сейчас не отвечает. Попробуйте чуть позже.',
      tooMany: 'Слишком много запросов к магазину. Подождите минуту и попробуйте снова.',
    },
  },

  data: {
    title: 'Данные',
    import: 'Импорт',
    importHint: 'Добавить предметы из резервной копии или из другого приложения',
    export: 'Экспорт',
    exportHint: 'Сохранить места хранения и всё, что в них, в файл Excel',
    exporting: 'Готовим файл…',
    exported: 'Файл сохранён в загрузки.',
    exportFailed: 'Не удалось экспортировать запасы.',
    importFrom: 'Импорт из',
    sources: {
      'pantry-pal': {
        name: 'Резервная копия Pantry Pal',
        hint: 'Файл, сохранённый через «Экспорт»',
        steps: [
          'В Pantry Pal откройте «Данные» в меню ⋮ и выберите «Экспорт».',
          'Перенесите сохранённый файл .xlsx на это устройство.',
          'Выберите его ниже.',
        ],
        note: 'Ничего не заменяется: то, что уже есть, остаётся как есть, а предметы, удалённые после копии, возвращаются.',
      },
      'kitchen-pal': {
        name: 'KitchenPal',
        hint: 'Файл Excel, который экспортирует KitchenPal',
        steps: [
          'В KitchenPal экспортируйте инвентарь кладовой в файл Excel.',
          'Перенесите файл .xlsx на это устройство.',
          'Выберите его ниже.',
        ],
        note: 'Ничего не заменяется: всё добавляется к тому, что у вас есть, поэтому файл, импортированный дважды, добавляет всё дважды.',
      },
    },
    chooseFile: 'Выбрать файл',
    fileHint: 'Файл Excel (.xlsx)',
    fileSize: (kilobytes: number) => `${formatNumber(kilobytes)}\u00A0КБ`,
    submit: 'Импортировать',
    submitting: 'Импортируем…',
    done: 'Готово',
    summary: {
      title: 'Импорт завершён',
      createdItems: 'Новые предметы',
      updatedItems: 'Пополненные предметы',
      restoredItems: 'Восстановленные предметы',
      unchangedItems: 'Уже были на месте',
      addedUnits: 'Добавлено штук',
      nothingNew: 'Ничего нового: всё из файла уже есть.',
      newLocations: (names: readonly string[]) =>
        `${plural(names.length, {
          one: 'Новое место хранения:',
          few: 'Новые места хранения:',
          many: 'Новые места хранения:',
          other: 'Новые места хранения:',
        })} ${formatList(names.map((name) => `«${name}»`))}`,
      capped: (max: number) =>
        `В предмете помещается до ${formatNumber(max)} штук, поэтому остальное не добавлено:`,
      cappedItem: (name: string, count: number) => `«${name}»: ${formatNumber(count)}`,
      skipped: (count: number) =>
        plural(count, {
          one: 'Пропущена # строка',
          few: 'Пропущены # строки',
          many: 'Пропущено # строк',
          other: 'Пропущено # строки',
        }),
      skippedRow: (sheet: string, row: number, name: string | null, reason: string) =>
        `${sheet}, строка ${formatNumber(row)}${name === null ? '' : ` («${name}»)`}: ${reason}`,
      reasons: {
        'no-name': 'нет названия',
        'no-quantity': 'нет количества',
        'nothing-left': 'ничего не осталось',
        'unknown-item': 'указан предмет, которого нет в файле',
        'invalid-value': 'значение, которое не удалось прочитать',
      },
    },
    errors: {
      notAWorkbook: 'Это не файл Excel (.xlsx). Выберите файл, который экспортировало приложение.',
      wrongFormat: {
        'pantry-pal':
          'Это не резервная копия Pantry Pal, или её сделала более новая версия Pantry Pal.',
        'kitchen-pal': 'Это не экспорт KitchenPal: в нём нет столбцов Product и Pieces.',
      },
      tooManyRows: (max: number) =>
        `В файле больше ${formatNumber(max)} строк — больше, чем принимает один импорт.`,
      tooLarge: (megabytes: number) =>
        `Файл слишком большой: импорт принимает до ${formatNumber(megabytes)}\u00A0МБ.`,
    },
  },

  assistant: {
    open: 'Рассказать помощнику',
    title: 'Помощник',
    intro:
      'Напишите своими словами, что вы использовали, купили или убрали на место. Перед сохранением вы увидите каждое изменение.',
    placeholder: 'На кухне у меня осталось 3 упаковки макарон плюс одна наполовину использованная',
    length: (used: number, max: number) => `${formatNumber(used)} / ${formatNumber(max)}`,
    interpret: 'Показать изменения',
    interpreting: 'Читаем…',
    offline: 'Помощнику нужна связь. Написанное останется здесь, пока вы не вернётесь в сеть.',
    editText: 'Изменить текст',
    preview: 'Отметьте изменения, которые нужно внести',
    nothingFound: 'В этом тексте не сказано, что изменить.',
    unresolved: 'Не понято',
    unresolvedReason: 'Не удалось сопоставить это ни с чем в ваших запасах.',
    apply: (count: number) =>
      plural(count, {
        one: 'Применить # изменение',
        few: 'Применить # изменения',
        many: 'Применить # изменений',
        other: 'Применить # изменения',
      }),
    applyShort: 'Применить',
    applying: 'Применяем…',
    applied: (count: number) =>
      plural(count, {
        one: 'Применено # изменение.',
        few: 'Применено # изменения.',
        many: 'Применено # изменений.',
        other: 'Применено # изменения.',
      }),
    someItem: 'предмет',
    quoted: (text: string) => `«${text}»`,
    actions: {
      addItem: (name: string, space: string) => `Добавить «${name}» → ${space}`,
      addUnits: (name: string) => `Ещё «${name}»`,
      setQuantity: (name: string, amount: string) => `«${name}»: теперь ${amount}`,
      useUp: (name: string) => `Использовано: «${name}»`,
      discard: (name: string) => `Выброшено: «${name}»`,
      updateUnit: (name: string) => `«${name}», одна штука`,
      moveItem: (name: string, space: string) => `Переложить «${name}» → ${space}`,
      addToList: (name: string, list: string) => `Добавить «${name}» в список «${list}»`,
      checkEntry: (name: string) => `В корзине: «${name}»`,
      uncheckEntry: (name: string) => `Снова купить: «${name}»`,
      buyEntry: (name: string) => `Куплено: «${name}»`,
      removeEntry: (name: string, list: string) => `Убрать «${name}» из списка «${list}»`,
    },
    details: {
      all: 'всё',
      some: (count: number, of: number) => `${formatNumber(count)} из ${formatNumber(of)}`,
      opened: (date: string) => `открыто ${date}`,
      left: (percent: string) => `осталось ${percent}`,
      expires: (date: string) => `годен до ${date}`,
      newItem: 'новый',
      toBuy: (amount: string) => `купить ${amount}`,
      restocked: (amount: string) => `${amount} вернётся на полку`,
    },
    errors: {
      unavailable: 'На этом сервере помощник недоступен.',
      tooMany: 'Слишком много запросов подряд. Подождите минуту и попробуйте снова.',
      unreadable: 'Помощник не смог разобрать этот текст. Попробуйте сформулировать иначе.',
      busy: 'Помощник занят. Попробуйте чуть позже.',
    },
  },

  connect: {
    heading: 'Подключение ассистента',
    title: (client: string) => `Подключить «${client}»?`,
    access: (client: string) =>
      `«${client}» сможет видеть и менять всё в ваших хозяйствах: места хранения, предметы и списки покупок — от вашего имени.`,
    redirect: (host: string) => `Ответ уйдёт на ${host}.`,
    revoke: 'Отключить его можно в любой момент в профиле.',
    allow: 'Разрешить',
    allowing: 'Подключаем…',
    deny: 'Отказать',
    leaving: 'Возвращаемся к ассистенту…',
    expired:
      'Этот запрос истёк или на него уже ответили. Начните подключение заново из ассистента.',
    incomplete: 'Ссылка неполная. Начните подключение заново из ассистента.',
    backToApp: 'Вернуться в Pantry Pal',
  },

  connections: {
    title: 'Подключённые ассистенты',
    intro:
      'Расскажите Claude, ChatGPT или другому ассистенту, что вы использовали или купили, — и он обновит ваши запасы. В его настройках добавьте свой коннектор с этим адресом:',
    copy: 'Копировать',
    copied: 'Скопировано',
    none: 'Пока ни один ассистент не подключён.',
    since: (date: string) => `Подключён ${date}`,
    lastUsed: (date: string) => `последний раз ${date}`,
    disconnect: 'Отключить',
    disconnecting: 'Отключаем…',
    loadFailed: 'Не удалось загрузить подключённых ассистентов.',
  },

  notifications: {
    title: 'Уведомления',
    intro:
      'Узнавайте о запасах на этом устройстве, даже когда приложение закрыто. У каждого устройства свои переключатели.',
    loadFailed: 'Не удалось загрузить настройки уведомлений.',
    unsupported: 'Этот браузер не может показывать уведомления Pantry Pal.',
    needsInstall:
      'На iPhone или iPad сначала добавьте Pantry Pal на экран «Домой» («Поделиться», затем «На экран „Домой“») и включите уведомления оттуда.',
    blocked:
      'Уведомления для этого сайта заблокированы. Разрешите их в настройках сайта в браузере и вернитесь сюда.',
    turnOn: 'Включить уведомления',
    turningOn: 'Включаем…',
    notAllowed: 'Уведомления не разрешены, поэтому ничего не изменилось.',
    turnOnFailed: 'Не удалось включить уведомления. Попробуйте ещё раз.',
    saveFailed: 'Не удалось сохранить изменение. Попробуйте ещё раз.',
    topicsLegend: 'Сообщать о',
    topics: {
      expiry: {
        label: 'Последний день, чтобы что-то использовать',
        hint: (time: string) => `В ${time}: всё, у чего сегодня последний день.`,
      },
      'list-added': {
        label: 'Новое в списке покупок',
        hint: 'Что добавляет другой участник или что у него закончилось.',
      },
      'list-bought': {
        label: 'Покупки',
        hint: 'Когда другой участник отмечает купленное по списку.',
      },
      members: {
        label: 'Участники домохозяйства',
        hint: 'Кто-то присоединяется к вашему домохозяйству или добавляет вас в своё.',
      },
    },
    sendTest: 'Отправить тестовое',
    sendingTest: 'Отправляем…',
    testSent: 'Отправлено. Оно должно появиться через мгновение.',
    testFailed: 'Не удалось отправить тестовое уведомление. Попробуйте позже.',
    turnOff: 'Выключить на этом устройстве',
    turningOff: 'Выключаем…',
  },

  planner: {
    title: 'Планировщик',
    description: 'Планирование меню скоро появится.',
  },
} satisfies Messages;
