import { describe, expect, it } from 'vitest';

import { findPageRecipe } from './page-recipe';

const page = (head: string, body = ''): string =>
  `<!doctype html><html lang="ru-RU"><head>${head}</head><body>${body}</body></html>`;

const jsonLd = (value: unknown): string =>
  `<script type="application/ld+json">${JSON.stringify(value)}</script>`;

describe('findPageRecipe', () => {
  it('reads a schema.org Recipe from JSON-LD, inside a @graph', () => {
    const recipe = findPageRecipe(
      page(
        jsonLd({
          '@context': 'https://schema.org',
          '@graph': [
            { '@type': 'WebPage', name: 'Блины на молоке — рецепт' },
            {
              '@type': 'Recipe',
              name: 'Блины на молоке',
              recipeYield: '4 порции',
              recipeIngredient: ['Молоко — 500 мл', 'Яйца — 2 шт.', 'Мука — 250 г'],
              recipeInstructions: [
                { '@type': 'HowToStep', text: 'Смешайте молоко с яйцами.' },
                { '@type': 'HowToStep', text: 'Всыпьте муку и жарьте.' },
              ],
              image: ['https://example.com/bliny.jpg'],
            },
          ],
        }),
      ),
    );

    expect(recipe).toMatchObject({
      title: 'Блины на молоке',
      ingredients: ['Молоко — 500 мл', 'Яйца — 2 шт.', 'Мука — 250 г'],
      sections: [{ name: null, steps: ['Смешайте молоко с яйцами.', 'Всыпьте муку и жарьте.'] }],
      imageUrl: 'https://example.com/bliny.jpg',
      language: 'ru-RU',
    });
    expect(recipe?.servings).toContain('4');
  });

  it('keeps the steps grouped as the site grouped them', () => {
    const recipe = findPageRecipe(
      page(
        jsonLd({
          '@type': 'Recipe',
          name: 'Torte',
          inLanguage: 'de',
          recipeIngredient: ['200 g Mehl'],
          recipeInstructions: [
            {
              '@type': 'HowToSection',
              name: 'Teig',
              itemListElement: [{ '@type': 'HowToStep', text: 'Mehl sieben.' }],
            },
            {
              '@type': 'HowToSection',
              name: 'Creme',
              itemListElement: [{ '@type': 'HowToStep', text: 'Sahne schlagen.' }],
            },
          ],
        }),
      ),
    );

    expect(recipe?.sections).toEqual([
      { name: 'Teig', steps: ['Mehl sieben.'] },
      { name: 'Creme', steps: ['Sahne schlagen.'] },
    ]);
    // `inLanguage` wins over the page's own language.
    expect(recipe?.language).toBe('de');
  });

  it('falls back to microdata when the page has no JSON-LD recipe', () => {
    const recipe = findPageRecipe(
      page(
        '',
        `<div itemscope itemtype="http://schema.org/Recipe">
           <h1 itemprop="name">Сырники</h1>
           <ul>
             <li itemprop="recipeIngredient">Творог — 400 г</li>
             <li itemprop="recipeIngredient">Яйцо — 1 шт.</li>
           </ul>
           <div itemprop="recipeInstructions"><p>Смешайте творог с яйцом.</p></div>
         </div>`,
      ),
    );

    expect(recipe).toMatchObject({
      title: 'Сырники',
      ingredients: ['Творог — 400 г', 'Яйцо — 1 шт.'],
      language: 'ru-RU',
    });
    expect(recipe?.sections.flatMap((section) => section.steps)).toEqual([
      'Смешайте творог с яйцом.',
    ]);
  });

  it('answers null for a page without a recipe', () => {
    expect(findPageRecipe(page(jsonLd({ '@type': 'Article', name: 'Новости' })))).toBeNull();
  });
});
