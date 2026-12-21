import { ASSISTANT_ACTIONS, ASSISTANT_ACTION } from '@pantry-pal/shared';
import { ApplyAssistantActionsDto, validateDto } from '@pantry-pal/shared/dto';
import { describe, expect, it } from 'vitest';

import { ACTIONS_SCHEMA } from './action-schema';

/** Each member of the `anyOf`: its `type` literal and its properties. */
const members = (ACTIONS_SCHEMA.items as { anyOf: Array<Record<string, unknown>> }).anyOf.map(
  (member) => {
    const properties = member.properties as Record<string, { enum?: string[] }>;
    return { type: properties.type?.enum?.[0], properties: Object.keys(properties) };
  },
);

const itemId = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
const apply = (action: Record<string, unknown>) =>
  validateDto(ApplyAssistantActionsDto, { actions: [{ quote: '', ...action }] });

describe('apply_changes input schema', () => {
  it('describes every action the DTO takes, once', () => {
    expect(members.map((member) => member.type).toSorted()).toEqual(
      [...ASSISTANT_ACTIONS].toSorted(),
    );
  });

  it('asks for exactly the fields update-item validates', () => {
    const updateItem = members.find((member) => member.type === ASSISTANT_ACTION.UpdateItem);
    expect(updateItem?.properties.toSorted()).toEqual(
      ['type', 'quote', 'itemId', 'ingredientId', 'isEdible'].toSorted(),
    );
  });
});

describe('update-item', () => {
  const type = ASSISTANT_ACTION.UpdateItem;

  it('takes an ingredient, an edibility, or both, each null to leave it', () => {
    expect(apply({ type, itemId, ingredientId: 'en:noodle', isEdible: null }).ok).toBe(true);
    expect(apply({ type, itemId, ingredientId: null, isEdible: false }).ok).toBe(true);
    expect(apply({ type, itemId, ingredientId: 'en:noodle', isEdible: true }).ok).toBe(true);
  });

  it('wants every field sent, null rather than left out', () => {
    expect(apply({ type, itemId, isEdible: false }).ok).toBe(false);
    expect(apply({ type, itemId, ingredientId: 'en:noodle' }).ok).toBe(false);
  });

  it('refuses a malformed item id, an empty ingredient and a non-boolean', () => {
    expect(apply({ type, itemId: 'I1', ingredientId: null, isEdible: false }).ok).toBe(false);
    expect(apply({ type, itemId, ingredientId: '', isEdible: null }).ok).toBe(false);
    expect(apply({ type, itemId, ingredientId: null, isEdible: 'no' }).ok).toBe(false);
  });
});
