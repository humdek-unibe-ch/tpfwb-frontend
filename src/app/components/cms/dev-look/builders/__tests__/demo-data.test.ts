/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import type { IRuleGroup } from '../../../shared/builders/builder.types';
import { countRules, levelOf } from '../../../shared/builders/rule-tree';
import { demoSections } from '../demo-data';

const groupsIn = (group: IRuleGroup): IRuleGroup[] =>
    [group, ...group.items.flatMap((item) => (item.kind === 'group' ? groupsIn(item) : []))];

/** Every object and list inside a value. */
function objectsIn(value: unknown): object[] {
    if (typeof value !== 'object' || value === null) return [];
    return [value, ...Object.values(value).flatMap(objectsIn)];
}

describe('the made-up page', () => {
    it('has the twelve sections, each with its rules and sources', () => {
        const sections = demoSections();
        expect(sections.map((section) => section.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
        expect(Object.fromEntries(sections.map((section) => [section.name, [countRules(section.condition), section.sources.length]]))).toEqual({
            'info-title': [0, 0], 'info-text': [0, 0], 'pilot-note': [4, 0], 'last-entry': [0, 2], 'info-links': [0, 0],
            'follow-up-invitation': [13, 0], 'mood-message': [5, 1], 'walk-summary': [0, 1], 'day-view': [0, 1], 'mood-list': [0, 1],
            'old-note': [0, 0], 'info-contact': [0, 0],
        });
        expect(sections.filter((section) => section.isUnreadable).map((section) => section.name)).toEqual(['old-note']);
    });

    it('has a long condition of 13 rules on 3 levels', () => {
        const condition = demoSections().find((section) => section.name === 'follow-up-invitation')?.condition;
        if (!condition) throw new Error('no section');
        expect(countRules(condition)).toBe(13);
        expect(Math.max(...groupsIn(condition).map((group) => levelOf(condition, group.id)))).toBe(3);
    });

    it('gives new objects with the same ids at every call', () => {
        const [one, two] = [demoSections(), demoSections()];
        expect(one).toEqual(two);
        const first = new Set(objectsIn(one));
        expect(objectsIn(two).filter((entry) => first.has(entry))).toEqual([]);
    });
});
