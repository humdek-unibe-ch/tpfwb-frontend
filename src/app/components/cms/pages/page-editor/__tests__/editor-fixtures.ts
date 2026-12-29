/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { vi } from 'vitest';
import type { IEditorSection } from '../editor.types';
import type { ISectionRowHandlers } from '../SectionRow';

/** A section for a test; a container when it gets children. */
export function section(id: number, name: string, over: Partial<IEditorSection> = {}): IEditorSection {
    return {
        id,
        name,
        style: over.children ? 'container' : 'text',
        canHaveChildren: Boolean(over.children),
        condition: [],
        dataSources: [],
        styleId: 1,
        position: 0,
        children: [],
        ...over,
    };
}

export function rowHandlers() {
    return {
        onOpen: vi.fn(),
        onFold: vi.fn(),
        onTick: vi.fn(),
        onCondition: vi.fn(),
        onData: vi.fn(),
        onAdd: vi.fn(),
        onRemove: vi.fn(),
    } satisfies ISectionRowHandlers;
}
