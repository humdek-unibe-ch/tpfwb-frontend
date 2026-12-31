/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { DEMO_LISTS } from '../../../dev-look/builders/demo-data';
import type { IRule, IRuleField, IRuleGroup } from '../builder.types';
import { conditionFields } from '../rule-fields';
import {
    MAX_LEVELS, MAX_RULES, addTo, changeRule, countRules, emptyGroup, incompleteIds, isIncomplete, levelOf, newRule, removeFrom,
    sameRules, setMode, withField, withOperator,
} from '../rule-tree';

const fields = conditionFields(DEMO_LISTS, []);
const field = (value: string): IRuleField => {
    const found = fields.find((entry) => entry.value === value);
    if (!found) throw new Error(`no field ${value}`);
    return found;
};
const operator = (name: string, value: string) => {
    const found = field(name).operators.find((entry) => entry.value === value);
    if (!found) throw new Error(`no comparison ${value}`);
    return found;
};

const language: IRule = { kind: 'rule', id: 'language', field: 'language', operator: '=', values: ['1'] };
const platform: IRule = { kind: 'rule', id: 'platform', field: 'platform', operator: '=', values: ['web'] };
const date: IRule = { kind: 'rule', id: 'date', field: 'current_date', operator: '>=', values: ['2027-01-04'] };
const inner: IRuleGroup = { kind: 'group', id: 'inner', mode: 'all', items: [platform] };
const outer: IRuleGroup = { kind: 'group', id: 'outer', mode: 'any', items: [language, inner] };
const root: IRuleGroup = { kind: 'group', id: 'root', mode: 'all', items: [date, outer] };

/** Runs a change and proves that the tree it was given stays as it was. */
function changed(change: () => IRuleGroup): IRuleGroup {
    const before = structuredClone(root);
    const result = change();
    expect(root).toEqual(before);
    return result;
}

describe('the tree of rules', () => {
    it('adds a new rule at the end of the group it is meant for', () => {
        const rule = newRule(field('user_group'));
        expect(rule).toMatchObject({ kind: 'rule', field: 'user_group', operator: 'in', values: [] });
        expect(changed(() => addTo(root, 'inner', rule))).toEqual({
            ...root, items: [date, { ...outer, items: [language, { ...inner, items: [platform, rule] }] }],
        });
        expect(emptyGroup()).toMatchObject({ kind: 'group', mode: 'all', items: [] });
        expect(emptyGroup('any').id).not.toBe(emptyGroup('any').id);
    });

    it('removes a rule, and a group with everything in it', () => {
        expect(changed(() => removeFrom(root, 'platform')).items[1]).toEqual({ ...outer, items: [language, { ...inner, items: [] }] });
        expect(changed(() => removeFrom(root, 'outer')).items).toEqual([date]);
    });

    it('changes one rule, and two trees are the same without regard to ids', () => {
        const other = { ...platform, values: ['mobile'] };
        const result = changed(() => changeRule(root, other));
        expect(result).toEqual({ ...root, items: [date, { ...outer, items: [language, { ...inner, items: [other] }] }] });
        expect(sameRules(root, result)).toBe(false);
        expect(sameRules(root, { ...root, id: 'x', items: [{ ...date, id: 'y' }, { ...outer, id: 'z' }] })).toBe(true);
    });

    it('changes all and any of one group only', () => {
        const result = changed(() => setMode(root, 'inner', 'any'));
        expect(result).toEqual({ ...root, items: [date, { ...outer, items: [language, { ...inner, mode: 'any' }] }] });
        expect(sameRules(root, result)).toBe(false);
    });

    it('counts the rules of every level', () => {
        expect(countRules(root)).toBe(3);
        expect(countRules(emptyGroup())).toBe(0);
        expect(MAX_RULES).toBe(15);
    });

    it('knows how deep a group stands', () => {
        expect(['root', 'outer', 'inner', 'gone'].map((id) => levelOf(root, id))).toEqual([1, 2, 3, 0]);
        expect(MAX_LEVELS).toBe(3);
    });
});

describe('a rule that changes', () => {
    it('keeps its comparison for a field of the same kind, and starts anew for another kind', () => {
        const isNot = { ...language, operator: '!=' };
        expect(withField(isNot, field('platform'), field('language'))).toEqual({ ...isNot, field: 'platform', values: [] });
        expect(withField(isNot, field('user_group'), field('language'))).toEqual({ ...isNot, field: 'user_group', operator: 'in', values: [] });
        expect(withField(isNot, field('current_date'), field('language')))
            .toEqual({ ...isNot, field: 'current_date', operator: '=', values: [] });
        const between = { ...date, operator: 'between', values: ['2027-01-04', '2027-01-05'] };
        expect(withField(between, field('current_date'), field('current_date')).values).toEqual(['', '']);
    });

    it('keeps the first value when the comparison takes two, and none when it takes none', () => {
        expect(withOperator(date, operator('current_date', 'between'))).toEqual({ ...date, operator: 'between', values: ['2027-01-04', ''] });
        expect(withOperator({ ...date, operator: 'between', values: ['a', 'b'] }, operator('current_date', '<')).values).toEqual(['a']);
        expect(withOperator(date, { value: 'null', label: 'is empty', takes: 'none' })).toEqual({ ...date, operator: 'null', values: [] });
        expect(date.values).toEqual(['2027-01-04']);
    });

    it('is incomplete while a value is missing, also for a field that is gone', () => {
        const half: IRule = { ...date, id: 'half', operator: 'between', values: ['2027-01-04', ' '] };
        const blank: IRule = { ...language, id: 'blank', values: [] };
        const none: IRule = { ...date, id: 'none', field: '{{mood.mood_today}}', operator: 'null', values: [] };
        const gone: IRule = { ...date, id: 'gone', field: 'mood_old', operator: 'eq', values: ['3'] };
        const tree: IRuleGroup = { ...root, items: [half, date, { ...outer, items: [blank, none, gone] }] };
        expect(incompleteIds(tree, fields)).toEqual(['half', 'blank']);
        expect(isIncomplete({ ...gone, values: [''] }, fields)).toBe(true);
    });
});
