import { describe, expect, it } from 'vitest';

import { matchScore, rankHits, wordsOf } from './product-search';

const score = (query: string, name: string, aliases = ''): number =>
  matchScore(wordsOf(query), wordsOf(name), wordsOf(aliases));

describe('wordsOf', () => {
  it('lowercases, drops accents and punctuation, and keeps numbers', () => {
    expect(wordsOf('Crème fraîche 15 %')).toEqual(['creme', 'fraiche', '15']);
  });
});

describe('matchScore', () => {
  it('matches Russian and Ukrainian words whose endings differ', () => {
    expect(score('молока', 'Молоко 2,5%')).toBeGreaterThan(0);
    expect(score('яйца', 'Яйца куриные')).toBeGreaterThan(0);
  });

  it('does not take a longer word sharing a stem for the same word', () => {
    expect(score('молока', 'Кофе молотый')).toBe(0);
  });

  it('ranks an exact word above an inflected one, and a name above an alias', () => {
    expect(score('молоко', 'Молоко')).toBeGreaterThan(score('молока', 'Молоко'));
    expect(score('хліб', 'Хліб білий')).toBeGreaterThan(score('хліб', 'Багет', 'хліб'));
  });

  it('lets numbers only break ties', () => {
    expect(score('2.5', 'Молоко 2,5%')).toBe(0);
    expect(score('молоко 2.5', 'Молоко 2,5%')).toBeGreaterThan(score('молоко 2.5', 'Молоко 3,2%'));
  });
});

describe('rankHits', () => {
  it('puts the plainer of equally alike names first, and keeps unlike ones last', () => {
    const hits = [
      { name: 'Молоко 300г Ічня згущене з цукром та какао' },
      { name: 'Дзеркало настільне' },
      { name: 'Молоко 0,9 кг Молокія 2,5%' },
    ];
    expect(rankHits('Молоко', hits).map(({ hit, likeness }) => [hit.name, likeness > 0])).toEqual([
      ['Молоко 0,9 кг Молокія 2,5%', true],
      ['Молоко 300г Ічня згущене з цукром та какао', true],
      ['Дзеркало настільне', false],
    ]);
  });

  it('puts the same word above one alike', () => {
    const hits = [{ name: 'Яйце 20 г Kinder Surprise' }, { name: 'Яйця курячі С1 10 шт' }];
    expect(rankHits('Яйця', hits)[0]?.hit.name).toBe('Яйця курячі С1 10 шт');
  });
});
