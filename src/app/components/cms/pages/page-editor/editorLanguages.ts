/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { ILanguage } from '../../../../../types/responses/admin/languages.types';
import type { IEditorLanguage } from './editor.types';

/** The languages with a short code: `EN`, or the whole locale where two languages share it (`EN-GB`, `EN-US`). */
export function editorLanguages(languages: ILanguage[]): IEditorLanguage[] {
    const short = (language: ILanguage) => language.locale.split(/[-_]/)[0].toUpperCase();
    return languages.map((language) => {
        const isShared = languages.some((other) => other.id !== language.id && short(other) === short(language));
        return { id: language.id, code: isShared ? language.locale.toUpperCase() : short(language), name: language.language };
    });
}
