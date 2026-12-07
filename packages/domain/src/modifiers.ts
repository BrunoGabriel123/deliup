import { fail } from './errors';

export interface ModifierOptionRule {
  id: string;
  name: string;
  priceDeltaCents: number;
  active: boolean;
  maxQuantity: number;
}

export interface ModifierGroupRule {
  id: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  required: boolean;
  options: ModifierOptionRule[];
}

export interface ModifierSelection {
  optionId: string;
  quantity: number;
}

export interface ResolvedOption {
  optionId: string;
  groupId: string;
  groupName: string;
  name: string;
  priceDeltaCents: number;
  quantity: number;
}

export function validateModifierSelection(
  groups: ModifierGroupRule[],
  selections: ModifierSelection[],
): ResolvedOption[] {
  const optionIndex = new Map<string, { group: ModifierGroupRule; option: ModifierOptionRule }>();
  for (const group of groups) {
    for (const option of group.options) {
      optionIndex.set(option.id, { group, option });
    }
  }

  const seen = new Set<string>();
  const byGroup = new Map<string, ResolvedOption[]>();
  for (const selection of selections) {
    if (seen.has(selection.optionId)) {
      fail('MODIFIER_DUPLICATE', 'The same option was selected more than once');
    }
    seen.add(selection.optionId);
    const match = optionIndex.get(selection.optionId);
    if (!match) {
      fail('MODIFIER_UNKNOWN', 'Selected option does not belong to this product');
    }
    if (!match.option.active) {
      fail('MODIFIER_INACTIVE', 'Selected option is not available');
    }
    if (!Number.isInteger(selection.quantity) || selection.quantity < 1) {
      fail('MODIFIER_QUANTITY', 'Option quantity must be at least 1');
    }
    if (selection.quantity > match.option.maxQuantity) {
      fail('MODIFIER_QUANTITY', 'Option quantity exceeds the allowed maximum');
    }
    if (match.option.priceDeltaCents < 0) {
      fail('MODIFIER_PRICE', 'Negative option prices are not allowed');
    }
    const resolved: ResolvedOption = {
      optionId: match.option.id,
      groupId: match.group.id,
      groupName: match.group.name,
      name: match.option.name,
      priceDeltaCents: match.option.priceDeltaCents,
      quantity: selection.quantity,
    };
    const list = byGroup.get(match.group.id) ?? [];
    list.push(resolved);
    byGroup.set(match.group.id, list);
  }

  for (const group of groups) {
    const chosen = byGroup.get(group.id) ?? [];
    const min = group.required ? Math.max(group.minSelect, 1) : group.minSelect;
    if (chosen.length < min || chosen.length > group.maxSelect) {
      fail(
        'MODIFIER_SELECTION',
        `Group "${group.name}" requires between ${min} and ${group.maxSelect} options`,
      );
    }
  }

  return [...byGroup.values()].flat();
}
