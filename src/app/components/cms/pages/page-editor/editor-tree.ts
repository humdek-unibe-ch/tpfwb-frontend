/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { levelFromPointer } from '../page-sections/section-drop';
import type { IEditorSection, TOpenItem, TPlace } from './editor.types';

/** One visible row of the tree. */
export interface IEditorRow {
    section: IEditorSection;
    level: number;
    parentId: number | null;
}

/** The visible rows from top to bottom; what is inside a folded section is left out. */
export function rowsOf(sections: IEditorSection[], folded: ReadonlySet<number>): IEditorRow[] {
    const walk = (list: IEditorSection[], level: number, parentId: number | null): IEditorRow[] =>
        list.flatMap((section) => [
            { section, level, parentId },
            ...(folded.has(section.id) ? [] : walk(section.children, level + 1, section.id)),
        ]);
    return walk(sections, 0, null);
}

/** The section with this id, at any level. */
export function findSection(sections: IEditorSection[], id: number): IEditorSection | null {
    return pathTo(sections, id).at(-1) ?? null;
}

/** The ids of the sections around `id`, from the top level down, without `id`. */
export function parentsOf(sections: IEditorSection[], id: number): number[] {
    return pathTo(sections, id).slice(0, -1).map((section) => section.id);
}

/**
 * The section id a person looks for: `407`, `#407`, or `section-407` as the website writes it into the class and the
 * id of every section, also inside a longer text copied from the page's HTML. Null = no id.
 */
export function idInQuery(query: string): number | null {
    const text = query.trim();
    const found = /(?:^|[^\w-])section-(\d+)(?!\w)/i.exec(text) ?? /^#?(\d+)$/.exec(text);
    return found ? Number(found[1]) : null;
}

/**
 * The ids, in tree order, whose name, style or id contains the text; capitals do not matter. A whole id finds its
 * section alone, not every id that contains the number.
 */
export function searchSections(sections: IEditorSection[], query: string): number[] {
    const text = query.trim().toLowerCase();
    if (text === '') return [];
    const id = idInQuery(text);
    const hasSection = id !== null && findSection(sections, id) !== null;
    return rowsOf(sections, new Set())
        .filter(({ section }) =>
            section.id === id
            || section.name.toLowerCase().includes(text)
            || (!hasSection && [section.style, String(section.id)].some((value) => value.includes(text))))
        .map(({ section }) => section.id);
}

/** Whether the section may go there: not onto itself, not into itself, and only into a section that takes children. */
export function canPlace(sections: IEditorSection[], id: number, place: TPlace): boolean {
    if (!findSection(sections, id)) return false;
    if (place.kind === 'end') return true;
    const path = pathTo(sections, place.targetId);
    const target = path.at(-1);
    if (!target || path.some((section) => section.id === id)) return false;
    return place.kind === 'above' || place.kind === 'below' || target.canHaveChildren;
}

/** Whether the section stands at this place already, so a drop there changes nothing. */
export function standsAt(sections: IEditorSection[], id: number, place: TPlace): boolean {
    if (place.kind === 'end') return sections.at(-1)?.id === id;
    if (place.targetId === id) return true;
    const target = findSection(sections, place.targetId);
    if (place.kind === 'first') return target?.children[0]?.id === id;
    if (place.kind === 'inside') return target?.children.at(-1)?.id === id;
    const siblings = siblingsOf(sections, place.targetId);
    const index = siblings.findIndex((section) => section.id === place.targetId);
    return siblings[place.kind === 'above' ? index - 1 : index + 1]?.id === id;
}

/** The section a place lies in; null = the top level of the page. */
export function parentOfPlace(sections: IEditorSection[], place: TPlace): number | null {
    if (place.kind === 'end') return null;
    if (place.kind === 'first' || place.kind === 'inside') return place.targetId;
    return parentsOf(sections, place.targetId).at(-1) ?? null;
}

/**
 * The place as the server takes it. Positions stand 10 apart, so 5 more than the section before lies between two; -1
 * is the first. The server counts afresh after every write.
 */
export function positionOf(sections: IEditorSection[], place: TPlace): { parentId: number | null; position: number } {
    const parentId = parentOfPlace(sections, place);
    if (place.kind === 'first') return { parentId, position: -1 };
    const siblings = parentId === null ? sections : findSection(sections, parentId)?.children ?? [];
    let before = siblings.at(-1);
    if (place.kind === 'above' || place.kind === 'below') {
        const index = siblings.findIndex((section) => section.id === place.targetId);
        before = place.kind === 'above' ? siblings[index - 1] : siblings[index];
    }
    return { parentId, position: before ? before.position + 5 : -1 };
}

/** The ticked sections without those that go with a ticked parent. */
export function topMost(sections: IEditorSection[], ids: number[]): number[] {
    const ticked = new Set(ids);
    return ids.filter((id) => findSection(sections, id) && !parentsOf(sections, id).some((parent) => ticked.has(parent)));
}

/** Where Add starts: inside the open section, else below it, else at the end of the page. */
export function startPlace(sections: IEditorSection[], open: TOpenItem): TPlace {
    return placesFor(sections, open).find((place) => place.kind !== 'above') ?? { kind: 'end' };
}

/** The places Add offers for the open section. */
export function placesFor(sections: IEditorSection[], open: TOpenItem): TPlace[] {
    const section = typeof open === 'number' ? findSection(sections, open) : null;
    if (!section) return [{ kind: 'end' }];
    const targetId = section.id;
    return [
        ...(section.canHaveChildren ? [{ kind: 'inside' as const, targetId }] : []),
        { kind: 'above', targetId },
        { kind: 'below', targetId },
        { kind: 'end' },
    ];
}

/** The place in words. */
export function placeLabel(sections: IEditorSection[], place: TPlace): string {
    if (place.kind === 'end') return 'At the end of the page';
    const name = findSection(sections, place.targetId)?.name ?? `#${place.targetId}`;
    switch (place.kind) {
        case 'inside':
            return `Inside ${name}, at the end`;
        case 'first':
            return `Inside ${name}, at the start`;
        case 'above':
            return `Above ${name}`;
        default: // 'below'
            return `Below ${name}`;
    }
}

/**
 * Where a drop on a row lands, and the level its line is drawn at. Below the
 * last row of a block the pointer picks the level: further left climbs out of
 * the blocks that end with this row (the same rule as `sectionsToClimb`).
 */
export function dropPlace(
    sections: IEditorSection[],
    args: { rowId: number; isUpperHalf: boolean; isUnfolded: boolean; pointerX: number; rowLeft: number },
): { place: TPlace; lineLevel: number } {
    const { rowId, isUpperHalf, isUnfolded, pointerX, rowLeft } = args;
    const path = pathTo(sections, rowId);
    const row = path.at(-1);
    if (!row) return { place: { kind: 'end' }, lineLevel: 0 };
    const level = path.length - 1;

    if (isUpperHalf) return { place: { kind: 'above', targetId: rowId }, lineLevel: level };
    if (row.children.length > 0) {
        if (isUnfolded) return { place: { kind: 'first', targetId: rowId }, lineLevel: level + 1 };
    } else if (row.canHaveChildren) {
        return { place: { kind: 'inside', targetId: rowId }, lineLevel: level + 1 };
    }

    let lowest = level;
    while (lowest > 0 && path[lowest - 1].children.at(-1)?.id === path[lowest].id) lowest--;
    const lineLevel = levelFromPointer(pointerX, rowLeft, level, lowest);
    return { place: { kind: 'below', targetId: path[lineLevel].id }, lineLevel };
}

/** The sections that stand beside `id`, itself included. */
function siblingsOf(sections: IEditorSection[], id: number): IEditorSection[] {
    const parentId = parentsOf(sections, id).at(-1);
    return parentId === undefined ? sections : findSection(sections, parentId)?.children ?? [];
}

/** The sections from a top-level one down to `id` (empty when it is not in the tree). */
function pathTo(sections: IEditorSection[], id: number): IEditorSection[] {
    for (const section of sections) {
        if (section.id === id) return [section];
        const below = pathTo(section.children, id);
        if (below.length > 0) return [section, ...below];
    }
    return [];
}
