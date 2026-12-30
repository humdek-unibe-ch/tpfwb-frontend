/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * What the page editor remembers per device: the width of its tree and which groups of settings are folded, so every
 * page and section opens the way the person left the last one.
 */

import { createDeviceStore, readFlags } from '../app/store/deviceStore';

/** How wide the tree of the page editor starts, in px. */
export const PAGE_EDITOR_TREE_WIDTH = 480;

function readWidth(stored: unknown): number {
    return typeof stored === 'number' && Number.isFinite(stored) && stored > 0 ? stored : PAGE_EDITOR_TREE_WIDTH;
}

const treeWidth = createDeviceStore('tree', readWidth);

export function usePageEditorTreeWidth(): number {
    return treeWidth.use((width) => width);
}

/** A width that cannot be read is ignored. */
export function setPageEditorTreeWidth(width: number): void {
    if (Number.isFinite(width) && width > 0) treeWidth.set(Math.round(width));
}

/** Keyed `<inspector type>:<group>`; true = folded. */
const foldedGroups = createDeviceStore('folds', readFlags);

/** Whether the person folded the group; undefined = they never touched it. */
export function useIsGroupFolded(inspectorType: string, name: string): boolean | undefined {
    return foldedGroups.use((groups): boolean | undefined => groups[`${inspectorType}:${name}`]);
}

export function setGroupFolded(inspectorType: string, name: string, isFolded: boolean): void {
    foldedGroups.set({ ...foldedGroups.get(), [`${inspectorType}:${name}`]: isFolded });
}

/**
 * Inspector types for consistent naming
 */
export const INSPECTOR_TYPES = {
    PAGE: 'pageInspector',
    SECTION: 'sectionInspector',
    CONFIGURATION: 'configurationInspector'
} as const;

/**
 * Common section names for consistent naming
 */
export const INSPECTOR_SECTIONS = {
    CONTENT: 'content',
    PROPERTIES: 'properties',
    FIELDS: 'fields',
    SETTINGS: 'settings',
    ADVANCED: 'advanced'
} as const;
