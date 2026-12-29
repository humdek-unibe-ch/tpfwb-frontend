/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/

/** A section as the editor draws it, made from the server's answer (`fromServer.ts`). */
export interface IEditorSection {
    id: number;
    name: string;
    style: string;
    styleId: number;
    canHaveChildren: boolean;
    /** The server's order number among its siblings; never shown (D427). */
    position: number;
    /** The rules of the condition in words; empty = no condition. */
    condition: string[];
    /** The data sources in words; empty = none. */
    dataSources: string[];
    children: IEditorSection[];
}

export type TOpenItem = number | 'page' | null;

export type TPageState = 'published' | 'changed' | 'never';

/** Where a section goes: `first` = first child (a drop), `inside` = last child (Add). */
export type TPlace =
    | { kind: 'first' | 'inside' | 'above' | 'below'; targetId: number }
    | { kind: 'end' };

/** What one wants to know about a page without opening its settings. */
export interface IPageFacts {
    /** Its address on the website. */
    address: string;
    /** Open to everybody, also without an account; then the groups do not matter. */
    isOpen: boolean;
    /** The groups that see it; empty = nobody yet. */
    seenBy: string[];
    platforms: ('web' | 'app')[];
}

/** A language the texts are written in. */
export interface IEditorLanguage {
    id: number;
    /** Short, as it stands at a field: `EN`. */
    code: string;
    name: string;
}

export interface IEditorRights {
    canPublish: boolean;
    canDeletePage: boolean;
    canExport: boolean;
    canCreatePage: boolean;
    canReadVersions: boolean;
    canCompare: boolean;
}
