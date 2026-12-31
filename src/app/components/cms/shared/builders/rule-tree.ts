/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { FORM_LIST_LIMITS } from '../field-components/form-list/form-list-editor.utils';
import type { IOperator, IRule, IRuleField, IRuleGroup, TTakes } from './builder.types';
import { fieldOf, takesOf } from './rule-fields';

/** The server's limits of a filter; a condition keeps to the same. */
export const MAX_RULES: number = FORM_LIST_LIMITS.fixedFilterConditions;
export const MAX_LEVELS: number = FORM_LIST_LIMITS.fixedFilterDepth;

let lastId = 0;

/** An id for a new rule, group or row; it lives only while the builder is open. */
export function newId(): string {
    lastId += 1;
    return `r${lastId}`;
}

export function emptyGroup(mode: 'all' | 'any' = 'all'): IRuleGroup {
    return { kind: 'group', id: newId(), mode, items: [] };
}

/** The values a comparison needs, taken from the ones that are there. */
function valuesFor(takes: TTakes, values: string[]): string[] {
    if (takes === 'none') return [];
    if (takes === 'two') return [values[0] ?? '', values[1] ?? ''];
    return values.slice(0, 1);
}

export function newRule(field: IRuleField): IRule {
    const operator = field.operators[0];
    return {
        kind: 'rule', id: newId(), field: field.value, operator: operator?.value ?? '', values: valuesFor(operator?.takes ?? 'one', []),
    };
}

/** Changes every group from the inside out; what `change` gives back takes the group's place. */
function mapGroups(group: IRuleGroup, change: (group: IRuleGroup) => IRuleGroup): IRuleGroup {
    return change({ ...group, items: group.items.map((item) => (item.kind === 'group' ? mapGroups(item, change) : item)) });
}

export function addTo(root: IRuleGroup, groupId: string, item: IRule | IRuleGroup): IRuleGroup {
    return mapGroups(root, (group) => (group.id === groupId ? { ...group, items: [...group.items, item] } : group));
}

/** Removes a rule, or a group with everything in it. The root stays. */
export function removeFrom(root: IRuleGroup, id: string): IRuleGroup {
    return mapGroups(root, (group) => ({ ...group, items: group.items.filter((item) => item.id !== id) }));
}

export function changeRule(root: IRuleGroup, rule: IRule): IRuleGroup {
    return mapGroups(root, (group) => ({
        ...group, items: group.items.map((item) => (item.kind === 'rule' && item.id === rule.id ? rule : item)),
    }));
}

export function setMode(root: IRuleGroup, groupId: string, mode: 'all' | 'any'): IRuleGroup {
    return mapGroups(root, (group) => (group.id === groupId ? { ...group, mode } : group));
}

function rulesIn(group: IRuleGroup): IRule[] {
    return group.items.flatMap((item) => (item.kind === 'group' ? rulesIn(item) : [item]));
}

export function countRules(root: IRuleGroup): number {
    return rulesIn(root).length;
}

/** How deep a group stands; the root is 1, a group that is not there 0. */
export function levelOf(root: IRuleGroup, groupId: string): number {
    if (root.id === groupId) return 1;
    for (const item of root.items) {
        const level = item.kind === 'group' ? levelOf(item, groupId) : 0;
        if (level > 0) return level + 1;
    }
    return 0;
}

/**
 * The rule for another field, with empty values. The comparison stays when the new field has it and holds the same
 * kind of value as `before`, the field until now; without `before` it is enough that the new field has it.
 */
export function withField(rule: IRule, field: IRuleField, before?: IRuleField | null): IRule {
    const isSameKind = !before || before.valueKind === field.valueKind;
    const operator = (isSameKind ? field.operators.find((entry) => entry.value === rule.operator) : undefined) ?? field.operators[0];
    return { ...rule, field: field.value, operator: operator?.value ?? '', values: valuesFor(operator?.takes ?? 'one', []) };
}

export function withOperator(rule: IRule, operator: IOperator): IRule {
    return { ...rule, operator: operator.value, values: valuesFor(operator.takes, rule.values) };
}

/** Whether a value is missing. A field that is gone does not make a rule incomplete, only its value does. */
export function isIncomplete(rule: IRule, fields: IRuleField[]): boolean {
    const known = fieldOf(fields, [], rule.field)?.operators.find((operator) => operator.value === rule.operator);
    const takes = known?.takes ?? takesOf(rule.operator);
    if (takes === 'none') return false;
    const isBlank = (index: number) => (rule.values[index] ?? '').trim() === '';
    return isBlank(0) || (takes === 'two' && isBlank(1));
}

/** The ids of the rules without a value, from top to bottom. */
export function incompleteIds(root: IRuleGroup, fields: IRuleField[]): string[] {
    return rulesIn(root).filter((rule) => isIncomplete(rule, fields)).map((rule) => rule.id);
}

/** Whether two trees say the same; ids do not count. */
export function sameRules(a: IRuleGroup, b: IRuleGroup): boolean {
    return a.mode === b.mode && a.items.length === b.items.length && a.items.every((item, index) => {
        const other = b.items[index];
        if (item.kind === 'group') return other?.kind === 'group' && sameRules(item, other);
        return other?.kind === 'rule' && item.field === other.field && item.operator === other.operator
            && item.values.length === other.values.length && item.values.every((value, at) => value === other.values[at]);
    });
}
