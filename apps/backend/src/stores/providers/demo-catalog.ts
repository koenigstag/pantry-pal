/*
 * The demo store's catalog: everyday groceries and household goods, named in
 * every language the app speaks, so a household's own names find them whatever
 * language it writes in. Prices are in hryvnias, in kopiykas. Brands are made
 * up. One product is out of stock, so an order naming it shows how a store's
 * refusal looks.
 */

/** The languages the catalog names things in: the app's, without regions. */
export type CatalogLanguage = 'en' | 'uk' | 'ru' | 'de' | 'fr' | 'es';

/** What a package holds, in a unit each language writes its own way (`demo-store.ts`). */
export interface CatalogSize {
  value: number;
  unit: 'g' | 'kg' | 'ml' | 'l' | 'pcs';
}

export interface CatalogProduct {
  id: string;
  names: Readonly<Record<CatalogLanguage, string>>;
  /** Other words people use for it, in any language: searched, never shown. */
  aliases?: readonly string[];
  brand: string | null;
  size: CatalogSize;
  /** Kopiykas per package. */
  price: number;
  available: boolean;
}

/** The demo store's house brand: made up, like the store. */
const BASICS = 'Pantry Basics';
const FARM = 'Green Meadow';

const product = (
  id: string,
  names: CatalogProduct['names'],
  size: CatalogSize,
  price: number,
  extra: Partial<Pick<CatalogProduct, 'aliases' | 'brand' | 'available'>> = {},
): CatalogProduct => ({
  id,
  names,
  size,
  price,
  brand: extra.brand ?? null,
  available: extra.available ?? true,
  ...(extra.aliases !== undefined && { aliases: extra.aliases }),
});

const g = (value: number): CatalogSize => ({ value, unit: 'g' });
const kg = (value: number): CatalogSize => ({ value, unit: 'kg' });
const ml = (value: number): CatalogSize => ({ value, unit: 'ml' });
const l = (value: number): CatalogSize => ({ value, unit: 'l' });
const pcs = (value: number): CatalogSize => ({ value, unit: 'pcs' });

export const DEMO_CATALOG: readonly CatalogProduct[] = [
  // Dairy and eggs
  product(
    'milk-25',
    {
      en: 'Milk 2.5%',
      uk: 'Молоко 2,5%',
      ru: 'Молоко 2,5%',
      de: 'Milch 2,5 %',
      fr: 'Lait demi-écrémé 2,5 %',
      es: 'Leche semidesnatada 2,5 %',
    },
    ml(900),
    4290,
    { brand: FARM },
  ),
  product(
    'milk-32',
    {
      en: 'Whole milk 3.2%',
      uk: 'Молоко 3,2%',
      ru: 'Молоко 3,2%',
      de: 'Vollmilch 3,2 %',
      fr: 'Lait entier 3,2 %',
      es: 'Leche entera 3,2 %',
    },
    l(1),
    5190,
    { brand: FARM },
  ),
  product(
    'kefir',
    {
      en: 'Kefir 2.5%',
      uk: 'Кефір 2,5%',
      ru: 'Кефир 2,5%',
      de: 'Kefir 2,5 %',
      fr: 'Kéfir 2,5 %',
      es: 'Kéfir 2,5 %',
    },
    ml(900),
    4590,
    { brand: FARM },
  ),
  product(
    'yogurt',
    {
      en: 'Natural yogurt',
      uk: 'Йогурт натуральний',
      ru: 'Йогурт натуральный',
      de: 'Naturjoghurt',
      fr: 'Yaourt nature',
      es: 'Yogur natural',
    },
    g(300),
    3890,
    { brand: FARM, aliases: ['yoghurt', 'joghurt'] },
  ),
  product(
    'sour-cream',
    {
      en: 'Sour cream 15%',
      uk: 'Сметана 15%',
      ru: 'Сметана 15%',
      de: 'Saure Sahne 15 %',
      fr: 'Crème fraîche 15 %',
      es: 'Nata agria 15 %',
    },
    g(350),
    4490,
    { brand: FARM },
  ),
  product(
    'cottage-cheese',
    {
      en: 'Cottage cheese 5%',
      uk: 'Сир кисломолочний 5%',
      ru: 'Творог 5%',
      de: 'Hüttenkäse 5 %',
      fr: 'Fromage blanc 5 %',
      es: 'Requesón 5 %',
    },
    g(350),
    6490,
    { brand: FARM, aliases: ['творог', 'quark', 'сирок'] },
  ),
  product(
    'butter',
    {
      en: 'Butter 82%',
      uk: 'Масло вершкове 82%',
      ru: 'Масло сливочное 82%',
      de: 'Butter 82 %',
      fr: 'Beurre 82 %',
      es: 'Mantequilla 82 %',
    },
    g(200),
    8990,
    { brand: FARM },
  ),
  product(
    'hard-cheese',
    {
      en: 'Hard cheese',
      uk: 'Сир твердий',
      ru: 'Сыр твёрдый',
      de: 'Hartkäse',
      fr: 'Fromage à pâte dure',
      es: 'Queso curado',
    },
    g(200),
    11990,
    { brand: FARM, aliases: ['cheddar', 'gouda', 'käse'] },
  ),
  product(
    'mozzarella',
    {
      en: 'Mozzarella',
      uk: 'Моцарела',
      ru: 'Моцарелла',
      de: 'Mozzarella',
      fr: 'Mozzarella',
      es: 'Mozzarella',
    },
    g(125),
    6990,
    { brand: FARM, aliases: ['cheese', 'сир', 'сыр', 'käse', 'fromage', 'queso'] },
  ),
  product(
    'eggs-m',
    {
      en: 'Eggs, size M',
      uk: 'Яйця курячі, M',
      ru: 'Яйца куриные, M',
      de: 'Eier, Größe M',
      fr: 'Œufs, calibre M',
      es: 'Huevos, talla M',
    },
    pcs(10),
    6290,
    { brand: FARM, aliases: ['oeufs', 'egg'] },
  ),
  product(
    'eggs-l',
    {
      en: 'Eggs, size L',
      uk: 'Яйця курячі, L',
      ru: 'Яйца куриные, L',
      de: 'Eier, Größe L',
      fr: 'Œufs, calibre L',
      es: 'Huevos, talla L',
    },
    pcs(10),
    6990,
    { brand: FARM, aliases: ['oeufs', 'egg'] },
  ),

  // Bread, grains and pasta
  product(
    'bread-white',
    {
      en: 'White bread',
      uk: 'Хліб білий',
      ru: 'Хлеб белый',
      de: 'Weißbrot',
      fr: 'Pain blanc',
      es: 'Pan blanco',
    },
    g(500),
    2890,
    { brand: BASICS, aliases: ['батон', 'loaf', 'brot'] },
  ),
  product(
    'bread-rye',
    {
      en: 'Rye bread',
      uk: 'Хліб житній',
      ru: 'Хлеб ржаной',
      de: 'Roggenbrot',
      fr: 'Pain de seigle',
      es: 'Pan de centeno',
    },
    g(400),
    3290,
    { brand: BASICS, aliases: ['loaf', 'brot'] },
  ),
  product(
    'baguette',
    {
      en: 'Baguette',
      uk: 'Багет',
      ru: 'Багет',
      de: 'Baguette',
      fr: 'Baguette',
      es: 'Baguette',
    },
    g(250),
    2490,
    { brand: BASICS, aliases: ['bread', 'хліб', 'хлеб', 'pain', 'pan'] },
  ),
  product(
    'rice',
    {
      en: 'Long grain rice',
      uk: 'Рис довгозернистий',
      ru: 'Рис длиннозёрный',
      de: 'Langkornreis',
      fr: 'Riz long',
      es: 'Arroz largo',
    },
    kg(1),
    7490,
    { brand: BASICS, aliases: ['reis'] },
  ),
  product(
    'buckwheat',
    {
      en: 'Buckwheat',
      uk: 'Крупа гречана',
      ru: 'Крупа гречневая',
      de: 'Buchweizen',
      fr: 'Sarrasin',
      es: 'Trigo sarraceno',
    },
    kg(1),
    6990,
    { brand: BASICS, aliases: ['гречка'] },
  ),
  product(
    'spaghetti',
    {
      en: 'Spaghetti',
      uk: 'Спагеті',
      ru: 'Спагетти',
      de: 'Spaghetti',
      fr: 'Spaghetti',
      es: 'Espaguetis',
    },
    g(500),
    4590,
    { brand: BASICS, aliases: ['pasta', 'макарони', 'макароны', 'nudeln', 'pâtes'] },
  ),
  product(
    'penne',
    {
      en: 'Penne',
      uk: 'Пене',
      ru: 'Пенне',
      de: 'Penne',
      fr: 'Penne',
      es: 'Macarrones penne',
    },
    g(500),
    4590,
    { brand: BASICS, aliases: ['pasta', 'макарони', 'макароны', 'nudeln', 'pâtes'] },
  ),
  product(
    'oats',
    {
      en: 'Rolled oats',
      uk: 'Пластівці вівсяні',
      ru: 'Хлопья овсяные',
      de: 'Haferflocken',
      fr: "Flocons d'avoine",
      es: 'Copos de avena',
    },
    g(500),
    3990,
    { brand: BASICS, aliases: ['oatmeal', 'porridge', 'вівсянка', 'овсянка', 'геркулес'] },
  ),
  product(
    'flour',
    {
      en: 'Wheat flour',
      uk: 'Борошно пшеничне',
      ru: 'Мука пшеничная',
      de: 'Weizenmehl',
      fr: 'Farine de blé',
      es: 'Harina de trigo',
    },
    kg(1),
    3490,
    { brand: BASICS, aliases: ['mehl'] },
  ),
  product(
    'sugar',
    {
      en: 'Sugar',
      uk: 'Цукор',
      ru: 'Сахар',
      de: 'Zucker',
      fr: 'Sucre',
      es: 'Azúcar',
    },
    kg(1),
    4290,
    { brand: BASICS },
  ),
  product(
    'salt',
    {
      en: 'Salt',
      uk: 'Сіль',
      ru: 'Соль',
      de: 'Salz',
      fr: 'Sel',
      es: 'Sal',
    },
    kg(1),
    1590,
    { brand: BASICS },
  ),
  product(
    'sunflower-oil',
    {
      en: 'Sunflower oil',
      uk: 'Олія соняшникова',
      ru: 'Масло подсолнечное',
      de: 'Sonnenblumenöl',
      fr: 'Huile de tournesol',
      es: 'Aceite de girasol',
    },
    ml(850),
    7990,
    { brand: BASICS, aliases: ['олія', 'öl'] },
  ),
  product(
    'olive-oil',
    {
      en: 'Extra virgin olive oil',
      uk: 'Олія оливкова',
      ru: 'Масло оливковое',
      de: 'Natives Olivenöl extra',
      fr: "Huile d'olive vierge extra",
      es: 'Aceite de oliva virgen extra',
    },
    ml(500),
    29990,
    { aliases: ['öl'] },
  ),
  product(
    'coffee',
    {
      en: 'Ground coffee',
      uk: 'Кава мелена',
      ru: 'Кофе молотый',
      de: 'Gemahlener Kaffee',
      fr: 'Café moulu',
      es: 'Café molido',
    },
    g(250),
    18990,
  ),
  product(
    'tea',
    {
      en: 'Black tea, bags',
      uk: 'Чай чорний, пакетики',
      ru: 'Чай чёрный, пакетики',
      de: 'Schwarzer Tee, Beutel',
      fr: 'Thé noir, sachets',
      es: 'Té negro, bolsitas',
    },
    pcs(25),
    6990,
  ),
  product(
    'chocolate',
    {
      en: 'Dark chocolate 70%',
      uk: 'Шоколад чорний 70%',
      ru: 'Шоколад тёмный 70%',
      de: 'Zartbitterschokolade 70 %',
      fr: 'Chocolat noir 70 %',
      es: 'Chocolate negro 70 %',
    },
    g(100),
    5490,
  ),
  product(
    'biscuits',
    {
      en: 'Butter biscuits',
      uk: 'Печиво вершкове',
      ru: 'Печенье сливочное',
      de: 'Butterkekse',
      fr: 'Biscuits au beurre',
      es: 'Galletas de mantequilla',
    },
    g(200),
    3990,
    { brand: BASICS, aliases: ['cookies', 'kekse'] },
  ),

  // Fruit and vegetables
  product(
    'apples',
    {
      en: 'Apples',
      uk: 'Яблука',
      ru: 'Яблоки',
      de: 'Äpfel',
      fr: 'Pommes',
      es: 'Manzanas',
    },
    kg(1),
    3990,
    { aliases: ['apple', 'яблуко', 'яблоко', 'apfel'] },
  ),
  product(
    'bananas',
    {
      en: 'Bananas',
      uk: 'Банани',
      ru: 'Бананы',
      de: 'Bananen',
      fr: 'Bananes',
      es: 'Plátanos',
    },
    kg(1),
    6490,
  ),
  product(
    'oranges',
    {
      en: 'Oranges',
      uk: 'Апельсини',
      ru: 'Апельсины',
      de: 'Orangen',
      fr: 'Oranges',
      es: 'Naranjas',
    },
    kg(1),
    7990,
  ),
  product(
    'lemons',
    {
      en: 'Lemons',
      uk: 'Лимони',
      ru: 'Лимоны',
      de: 'Zitronen',
      fr: 'Citrons',
      es: 'Limones',
    },
    g(500),
    4990,
  ),
  product(
    'potatoes',
    {
      en: 'Potatoes',
      uk: 'Картопля',
      ru: 'Картофель',
      de: 'Kartoffeln',
      fr: 'Pommes de terre',
      es: 'Patatas',
    },
    kg(2),
    4990,
    { aliases: ['картошка', 'potato'] },
  ),
  product(
    'onions',
    {
      en: 'Onions',
      uk: 'Цибуля ріпчаста',
      ru: 'Лук репчатый',
      de: 'Zwiebeln',
      fr: 'Oignons',
      es: 'Cebollas',
    },
    kg(1),
    2490,
  ),
  product(
    'carrots',
    {
      en: 'Carrots',
      uk: 'Морква',
      ru: 'Морковь',
      de: 'Karotten',
      fr: 'Carottes',
      es: 'Zanahorias',
    },
    kg(1),
    2290,
    { aliases: ['möhren'] },
  ),
  product(
    'tomatoes',
    {
      en: 'Tomatoes',
      uk: 'Помідори',
      ru: 'Помидоры',
      de: 'Tomaten',
      fr: 'Tomates',
      es: 'Tomates',
    },
    kg(1),
    8990,
    { aliases: ['томати', 'томаты'] },
  ),
  product(
    'cucumbers',
    {
      en: 'Cucumbers',
      uk: 'Огірки',
      ru: 'Огурцы',
      de: 'Gurken',
      fr: 'Concombres',
      es: 'Pepinos',
    },
    kg(1),
    7990,
  ),
  product(
    'garlic',
    {
      en: 'Garlic',
      uk: 'Часник',
      ru: 'Чеснок',
      de: 'Knoblauch',
      fr: 'Ail',
      es: 'Ajo',
    },
    g(100),
    2990,
  ),

  // Meat and fish
  product(
    'chicken-fillet',
    {
      en: 'Chicken breast fillet',
      uk: 'Філе куряче',
      ru: 'Филе куриное',
      de: 'Hähnchenbrustfilet',
      fr: 'Filet de poulet',
      es: 'Pechuga de pollo',
    },
    kg(1),
    17990,
    { aliases: ['chicken', 'курка', 'курица', 'hähnchen', 'poulet', 'pollo'] },
  ),
  product(
    'minced-meat',
    {
      en: 'Minced pork and beef',
      uk: 'Фарш свино-яловичий',
      ru: 'Фарш свино-говяжий',
      de: 'Gemischtes Hackfleisch',
      fr: 'Viande hachée porc et bœuf',
      es: 'Carne picada mixta',
    },
    g(500),
    12990,
    { aliases: ['mince', 'ground meat', 'hack'] },
  ),
  product(
    'sausages',
    {
      en: 'Frankfurters',
      uk: 'Сосиски',
      ru: 'Сосиски',
      de: 'Wiener Würstchen',
      fr: 'Saucisses de Francfort',
      es: 'Salchichas',
    },
    g(400),
    9490,
    { aliases: ['sausages', 'würstchen'] },
  ),
  product(
    'salmon',
    {
      en: 'Salmon fillet',
      uk: 'Філе лосося',
      ru: 'Филе лосося',
      de: 'Lachsfilet',
      fr: 'Filet de saumon',
      es: 'Filete de salmón',
    },
    g(300),
    29990,
    { available: false, aliases: ['fish', 'риба', 'рыба', 'fisch', 'poisson', 'pescado'] },
  ),
  product(
    'tuna',
    {
      en: 'Tuna in its own juice',
      uk: 'Тунець у власному соку',
      ru: 'Тунец в собственном соку',
      de: 'Thunfisch im eigenen Saft',
      fr: 'Thon au naturel',
      es: 'Atún al natural',
    },
    g(160),
    7990,
    { aliases: ['canned', 'консерва', 'консервы', 'fish', 'риба', 'рыба'] },
  ),
  product(
    'green-peas',
    {
      en: 'Canned green peas',
      uk: 'Горошок зелений консервований',
      ru: 'Горошек зелёный консервированный',
      de: 'Erbsen in der Dose',
      fr: 'Petits pois en conserve',
      es: 'Guisantes en conserva',
    },
    g(420),
    3990,
    { brand: BASICS },
  ),

  // Drinks
  product(
    'orange-juice',
    {
      en: 'Orange juice',
      uk: 'Сік апельсиновий',
      ru: 'Сок апельсиновый',
      de: 'Orangensaft',
      fr: "Jus d'orange",
      es: 'Zumo de naranja',
    },
    l(1),
    6990,
  ),
  product(
    'water',
    {
      en: 'Still water',
      uk: 'Вода негазована',
      ru: 'Вода негазированная',
      de: 'Stilles Wasser',
      fr: 'Eau plate',
      es: 'Agua sin gas',
    },
    l(1.5),
    1890,
    { brand: BASICS, aliases: ['mineral'] },
  ),

  // Household and personal care
  product(
    'toilet-paper',
    {
      en: 'Toilet paper',
      uk: 'Туалетний папір',
      ru: 'Туалетная бумага',
      de: 'Toilettenpapier',
      fr: 'Papier toilette',
      es: 'Papel higiénico',
    },
    pcs(8),
    11990,
    { brand: BASICS },
  ),
  product(
    'dish-soap',
    {
      en: 'Dishwashing liquid',
      uk: 'Засіб для миття посуду',
      ru: 'Средство для мытья посуды',
      de: 'Spülmittel',
      fr: 'Liquide vaisselle',
      es: 'Lavavajillas a mano',
    },
    ml(500),
    6490,
    { brand: BASICS, aliases: ['dish soap', 'fairy'] },
  ),
  product(
    'laundry-detergent',
    {
      en: 'Laundry detergent',
      uk: 'Пральний порошок',
      ru: 'Стиральный порошок',
      de: 'Waschpulver',
      fr: 'Lessive en poudre',
      es: 'Detergente en polvo',
    },
    kg(1.5),
    18990,
    { brand: BASICS, aliases: ['washing powder', 'waschmittel'] },
  ),
  product(
    'toothpaste',
    {
      en: 'Toothpaste',
      uk: 'Зубна паста',
      ru: 'Зубная паста',
      de: 'Zahnpasta',
      fr: 'Dentifrice',
      es: 'Pasta de dientes',
    },
    ml(100),
    7490,
  ),
  product(
    'shampoo',
    {
      en: 'Shampoo',
      uk: 'Шампунь',
      ru: 'Шампунь',
      de: 'Shampoo',
      fr: 'Shampooing',
      es: 'Champú',
    },
    ml(400),
    14990,
  ),
  product(
    'soap',
    {
      en: 'Hand soap',
      uk: 'Мило',
      ru: 'Мыло',
      de: 'Seife',
      fr: 'Savon',
      es: 'Jabón',
    },
    g(90),
    2490,
    { brand: BASICS },
  ),
];
