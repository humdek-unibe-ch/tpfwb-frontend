/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IPageFieldsData, IPageSectionWithFields } from '../../../../../types/common/pages.type';
import type { IEditorSection, IPageFacts } from './editor.types';
import { conditionWords, dataSourceWords, type ISectionNames } from './section-words';

/** The server's sections as the editor draws them, in their order. */
export function toEditorSections(sections: IPageSectionWithFields[], names: ISectionNames): IEditorSection[] {
    return [...sections]
        .sort((a, b) => a.position - b.position)
        .map((section) => ({
            id: section.id,
            name: section.section_name,
            style: section.style_name,
            styleId: section.id_styles,
            canHaveChildren: Boolean(section.can_have_children),
            position: section.position,
            condition: conditionWords(section.condition, names),
            dataSources: dataSourceWords(section.data_config, names),
            children: toEditorSections(section.children ?? [], names),
        }));
}

/** The section as the server sent it: the builders take the stored text, not the words. */
export function findStored(sections: IPageSectionWithFields[], id: number): IPageSectionWithFields | null {
    for (const section of sections) {
        const found = section.id === id ? section : findStored(section.children ?? [], id);
        if (found) return found;
    }
    return null;
}

/** What the row "Page settings" and "Information" say about the page. */
export function toPageFacts(data: IPageFieldsData | undefined, address: string): IPageFacts {
    const target = data?.page.pageAccessType?.lookupCode;
    return {
        address,
        isOpen: data?.page.openAccess ?? false,
        seenBy: (data?.seen_by ?? []).map((group) => group.name),
        platforms: target === 'web' ? ['web'] : target === 'mobile' ? ['app'] : ['web', 'app'],
    };
}
