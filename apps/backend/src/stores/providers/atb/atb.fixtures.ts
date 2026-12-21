/*
 * Pages in ATB's markup, cut down to what the parsers read, for the specs.
 * Their shapes are copied from atbmarket.com as it served them on 2026-12-21:
 * a search card, a product page with its schema.org Product and add-to-cart
 * block, ATB ID's phone form, and the form for the SMS code as it answered a
 * real phone. The code form is still found by its shape (`findCodeForm`), so a
 * renamed field does not break the sign-in.
 */

export interface CardOptions {
  slug?: string;
  name?: string;
  price?: string;
  brand?: string;
  available?: boolean;
  measure?: 'unit' | 'weight';
}

export function searchCard({
  slug = 'kefir-420g-galicina-25',
  name = 'Кефір 420г Галичина 2,5% ',
  price = '34.30',
  brand = 'Галичина',
  available = true,
  measure = 'unit',
}: CardOptions = {}): string {
  return `<article class="
                catalog-item
                js-product-container
                ${available ? '' : 'catalog-item--ends                catalog-item--not-available'}
            ">
    <div class="catalog-item__photo">
      <a href="/product/${slug}" class="catalog-item__photo-link">
        <img src="https://src.zakaz.atbmarket.com/cache/photos/121899/catalog_list_121899.jpg" class="catalog-item__img" alt="Купити ${name}" width="440">
      </a>
      <div class="catalog-item__counter">
        <div class="b-addToCart" data-url="/shop/cart/wquantity" data-shopid="101332" data-productid="78118"
          data-brand="${brand}" data-itemid="2690" data-step="1" data-current-measure="${measure}" data-weight="0.44">
        </div>
      </div>
    </div>
    <div class="catalog-item__info">
      <div class="catalog-item__title wbh-1">
        <a href="/product/${slug}">${name}</a>
      </div>
    </div>
    <div class="catalog-item__bottom">
      <div class="catalog-item__product-price product-price product-price--weight product-price--sale">
        <data value="${price}" class="product-price__top">
          <span>34.<span class="product-price__coin">30</span></span>
        </data>
      </div>
    </div>
  </article>`;
}

export function page(body: string, signedIn = false): string {
  return `<!DOCTYPE html><html lang="uk"><head>
    <meta name="csrf-param" content="_csrf-shop">
    <meta name="csrf-token" content="token-123==">
  </head><body>
    <header>${signedIn ? '<a href="/cabinet">Кабінет</a>' : '<a href="/oidcauth?authclient=oidc" class="header__login">Увійти</a><a href="/cabinet">Кабінет</a>'}</header>
    ${body}
  </body></html>`;
}

export interface ProductOptions {
  name?: string;
  price?: string;
  availability?: 'InStock' | 'OutOfStock';
  productId?: string;
  shopId?: string;
  measure?: 'unit' | 'weight';
  signedIn?: boolean;
}

export function productPage({
  name = 'Кефір 420г Галичина 2,5%',
  price = '34.30',
  availability = 'InStock',
  productId = '78118',
  shopId = '101332',
  measure = 'unit',
  signedIn = false,
}: ProductOptions = {}): string {
  const product = {
    '@context': 'https://schema.org/',
    '@type': 'Product',
    name: `➤ ${name} купити в Києві та Україні за ціною від ${price} грн ★ АТБ Маркет`,
    image: 'https://src.zakaz.atbmarket.com/cache/photos/121899/catalog_product_main_121899.jpg',
    sku: productId,
    mpn: productId,
    brand: { '@type': 'Brand', name: 'Галичина' },
    offers: {
      '@type': 'Offer',
      url: 'https://www.atbmarket.com/product/kefir-420g-galicina-25',
      priceCurrency: 'UAH',
      price,
      availability,
    },
  };
  return page(
    `<script type="application/ld+json">{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[]}</script>
     <script type="application/ld+json">${JSON.stringify(product)}</script>
     <h1 class="page-title product-page__title">${name}</h1>
     <div class="product-about__counter">
       <div class="b-addToCart" data-url="/shop/cart/wquantity" data-first-step="1"
         data-shopid="${shopId}" data-productid="${productId}" data-itemid="2690"
         data-current-measure="${measure}" data-cache-value="0"></div>
     </div>`,
    signedIn,
  );
}

/**
 * The page of a product the shop does not sell now, as ATB served one on
 * 2026-12-21 once the account had chosen a store: no schema.org `Product`, a
 * price of 0.00, and the heading and cart block as usual.
 */
export function unsoldProductPage(signedIn = false): string {
  return page(
    `<script type="application/ld+json">{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[]}</script>
     <meta property="og:image" content="https://src.zakaz.atbmarket.com/cache/photos/96221/catalog_product_main_96221.jpg" />
     <h1 class="page-title product-page__title">Молоко 0,9 кг Молокія 2,5%</h1>
     <div class="product-price product-price--weight product-about__price">
       <data class="product-price__top" value="0">0.<span class="product-price__coin">00</span></data>
     </div>
     <div class="b-addToCart" data-url="/shop/cart/wquantity" data-first-step="1"
       data-shopid="101436" data-productid="125868" data-discount="undefined" data-brand="Молокія"
       data-category="Молоко" data-itemid="3602" data-step="1"
       data-current-measure="unit" data-cache-value="0"></div>`,
    signedIn,
  );
}

/** ATB ID's phone form, as `mobapp.atbmarket.com` serves it. */
export function phoneForm(uid = 'JCSxs70Sl2ju81rKRZDXY'): string {
  return `<!DOCTYPE html><html><body>
    <div id="login_h2_flash"><h2>Увійдіть за номером телефону</h2></div>
    <form onsubmit="return checkForm(this);" autocomplete="off" action="/auth/browser/interaction/${uid}/phone" method="post">
      <input id="phoneCode" required type="tel" name="code" minlength="3" maxlength="3" value="+38" disabled />
      <input id="phoneInput" required type="tel" name="rawPhone" minlength="14" maxlength="14"
        oninput="buttonActivate()" autofocus="on" placeholder="(123) 456 7890">
      <button type="submit" class="login login-submit disabled" disabled name="sendPhone">Далі</button>
      <input id="confirmPhone" required hidden type="phone" name="phone" minlength="13" maxlength="13" />
      <input id="referrerUrl" hidden type="text" name="referrer"  />
    </form>
  </body></html>`;
}

/**
 * The form for the SMS code, in the shape ATB ID answered the phone with on
 * 2026-12-21: posted to `…/login`, the code in `otp`, beside hidden fields.
 */
export function codeForm(uid = 'JCSxs70Sl2ju81rKRZDXY', flash = 'Введіть код з SMS'): string {
  return `<!DOCTYPE html><html><body>
    <div id="otp-flash"><h2>${flash}</h2></div>
    <form action="/auth/browser/interaction/${uid}/login" method="post">
      <input type="hidden" name="token" value="t0k3n" />
      <input type="hidden" name="phone" value="+380671234567" />
      <input type="hidden" name="counter" value="1" />
      <input type="hidden" name="referrer" value="https://www.atbmarket.com" />
      <input id="otp" type="tel" name="otp" maxlength="6" />
    </form>
  </body></html>`;
}

/**
 * ATB's cart page, cut down to its totals: the minimum order sits on the order
 * button only while it is disabled, as it was on 2026-12-21 for an account with
 * no store or way of delivery chosen.
 */
export function cartPage({
  total = '10.90',
  minimum = '199' as string | null,
}: { total?: string | null; minimum?: string | null } = {}): string {
  return page(
    `<div class="cart-total">
      ${total === null ? '' : `<div class="cart-total__price-name">Вартість товарів: <span class="total-amount">${total}</span></div>`}
      ${
        minimum === null
          ? '<a href="/shop/checkout/index" class="cart-total__send-order">Оформити замовлення</a>'
          : `<button class=" cart-total__order-disable" data-city-open data-city-address data-minsumorder="${minimum}"> Оберіть магазин та спосіб доставки </button>`
      }
    </div>`,
    true,
  );
}
