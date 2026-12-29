/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import {
    canPlace, dropPlace, findSection, parentOfPlace, parentsOf, placeLabel, placesFor, positionOf, rowsOf,
    searchSections, standsAt, startPlace, topMost,
} from '../editor-tree';
import type { IEditorSection, TPlace } from '../editor.types';

function section(id: number, name: string, children: IEditorSection[] | null = null): IEditorSection {
    return {
        id,
        name,
        style: children ? 'container' : 'text',
        canHaveChildren: children !== null,
        condition: [],
        dataSources: [],
        styleId: 1,
        position: 0,
        children: (children ?? []).map((child, index) => ({ ...child, position: index * 10 })),
    };
}

// a(b, c(d)), e
const [A, B, C, D, E] = [1, 2, 3, 4, 5];
const tree = [section(A, 'a', [section(B, 'b'), section(C, 'c', [section(D, 'd')])]), section(E, 'e')].map((item, index) => ({ ...item, position: index * 10 }));

describe('editor tree', () => {
    it('shows the rows from top to bottom without what is folded', () => {
        const rows = rowsOf(tree, new Set([C]));
        expect(rows.map((row) => row.section.id)).toEqual([A, B, C, E]);
        expect(rows.map((row) => row.level)).toEqual([0, 1, 1, 0]);
        expect(rows.map((row) => row.parentId)).toEqual([null, A, A, null]);
    });

    it('knows what is around and inside a section', () => {
        expect(parentsOf(tree, D)).toEqual([A, C]);
        expect(parentsOf(tree, E)).toEqual([]);
        expect(findSection(tree, D)?.name).toBe('d');
        expect(findSection(tree, 99)).toBeNull();
    });

    it('finds sections by name, style and id', () => {
        expect(searchSections(tree, ' D ')).toEqual([D]);
        expect(searchSections(tree, 'CONTAINER')).toEqual([A, C]);
        expect(searchSections(tree, '5')).toEqual([E]);
        expect(searchSections(tree, '  ')).toEqual([]);
        // As copied from the HTML of the page.
        for (const copied of ['4', '#4', 'section-4', '.section-4', '#section-4', '<div class="section-4 mt-2">']) {
            expect(searchSections(tree, copied), copied).toEqual([D]);
        }
        expect(searchSections(tree, 'section-9')).toEqual([]);
    });

    it('gives the server the parent and a position between the neighbours', () => {
        const at = (place: TPlace) => positionOf(tree, place);
        expect(at({ kind: 'first', targetId: A })).toEqual({ parentId: A, position: -1 });
        expect(at({ kind: 'inside', targetId: A })).toEqual({ parentId: A, position: 15 });
        expect(at({ kind: 'inside', targetId: E })).toEqual({ parentId: E, position: -1 });
        expect(at({ kind: 'above', targetId: B })).toEqual({ parentId: A, position: -1 });
        expect(at({ kind: 'above', targetId: C })).toEqual({ parentId: A, position: 5 });
        expect(at({ kind: 'below', targetId: B })).toEqual({ parentId: A, position: 5 });
        expect(at({ kind: 'below', targetId: A })).toEqual({ parentId: null, position: 5 });
        expect(at({ kind: 'end' })).toEqual({ parentId: null, position: 15 });
        expect(parentOfPlace(tree, { kind: 'above', targetId: D })).toBe(C);
    });

    it('knows when a section already stands at a place, so nothing is sent', () => {
        expect(standsAt(tree, C, { kind: 'below', targetId: B })).toBe(true);
        expect(standsAt(tree, B, { kind: 'above', targetId: C })).toBe(true);
        expect(standsAt(tree, B, { kind: 'first', targetId: A })).toBe(true);
        expect(standsAt(tree, C, { kind: 'inside', targetId: A })).toBe(true);
        expect(standsAt(tree, E, { kind: 'end' })).toBe(true);
        expect(standsAt(tree, C, { kind: 'above', targetId: B })).toBe(false);
        expect(standsAt(tree, D, { kind: 'below', targetId: A })).toBe(false);
    });

    it('removes a ticked section once, with its ticked children', () => {
        expect(topMost(tree, [D, A, E, 99])).toEqual([A, E]);
        expect(topMost(tree, [D, B])).toEqual([D, B]);
    });

    it('refuses a drop on itself, into its own children and into a style without children', () => {
        const refused: [number, TPlace][] = [
            [C, { kind: 'above', targetId: C }],
            [A, { kind: 'below', targetId: D }],
            [E, { kind: 'first', targetId: B }],
            [E, { kind: 'inside', targetId: B }],
        ];
        for (const [id, place] of refused) {
            expect(canPlace(tree, id, place)).toBe(false);
        }
        expect(canPlace(tree, E, { kind: 'above', targetId: B })).toBe(true);
    });

    it('starts Add inside the open section, below it, or at the end of the page', () => {
        const form = [section(1, 'consent-form', [section(2, 'parent-name')])];
        const start = (open: number | 'page' | null) => placeLabel(form, startPlace(form, open));
        expect(start(1)).toBe('Inside consent-form, at the end');
        expect(start(2)).toBe('Below parent-name');
        expect(start(null)).toBe('At the end of the page');
        expect(start('page')).toBe('At the end of the page');
    });

    it('offers "inside" only where children are allowed', () => {
        const kinds = (open: number | 'page' | null) => placesFor(tree, open).map((place) => place.kind);
        expect(kinds(C)).toEqual(['inside', 'above', 'below', 'end']);
        expect(kinds(B)).toEqual(['above', 'below', 'end']);
        expect(kinds(null)).toEqual(['end']);
        expect(kinds('page')).toEqual(['end']);
    });

    it('says every place in words', () => {
        expect(placeLabel(tree, { kind: 'inside', targetId: C })).toBe('Inside c, at the end');
        expect(placeLabel(tree, { kind: 'first', targetId: C })).toBe('Inside c, at the start');
        expect(placeLabel(tree, { kind: 'above', targetId: B })).toBe('Above b');
        expect(placeLabel(tree, { kind: 'below', targetId: B })).toBe('Below b');
        expect(placeLabel(tree, { kind: 'end' })).toBe('At the end of the page');
    });

    it('finds the place of a drop, and lets the pointer pick the level below the last row of a block', () => {
        const drop = (rowId: number, isUpperHalf: boolean, pointerX = 0, isUnfolded = true, sections = tree) =>
            dropPlace(sections, { rowId, isUpperHalf, isUnfolded, pointerX: 100 + pointerX, rowLeft: 100 });

        expect(drop(B, true)).toEqual({ place: { kind: 'above', targetId: B }, lineLevel: 1 });
        expect(drop(C, false)).toEqual({ place: { kind: 'first', targetId: C }, lineLevel: 2 });
        expect(drop(C, false, 40, false)).toEqual({ place: { kind: 'below', targetId: C }, lineLevel: 1 });
        expect(drop(E, false, 0, true, [section(E, 'e', [])])).toEqual({
            place: { kind: 'inside', targetId: E }, lineLevel: 1,
        });

        expect(drop(D, false, 40)).toEqual({ place: { kind: 'below', targetId: D }, lineLevel: 2 });
        expect(drop(D, false, 20)).toEqual({ place: { kind: 'below', targetId: C }, lineLevel: 1 });
        expect(drop(D, false, 4)).toEqual({ place: { kind: 'below', targetId: A }, lineLevel: 0 });
        // b is not the last child of a, so the pointer cannot climb out.
        expect(drop(B, false, 4)).toEqual({ place: { kind: 'below', targetId: B }, lineLevel: 1 });
    });
});
