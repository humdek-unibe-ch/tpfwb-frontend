/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { Ref } from 'react';
import type { ILanguage } from '../../../../../types/responses/admin/languages.types';

/** What the editor asks the open settings to do. */
export interface ISettingsHandle {
    /** Saves what is typed; false when it was refused. */
    save: () => Promise<boolean>;
}

/** What the settings of a section and of the page have in common. */
export interface ISettingsProps {
    ref?: Ref<ISettingsHandle>;
    languages: ILanguage[];
    /** The language the texts are edited in; it stays when another section is opened. */
    language: ILanguage;
    onLanguage: (id: number) => void;
    /** On a phone: back to the tree. */
    onBack?: () => void;
}
