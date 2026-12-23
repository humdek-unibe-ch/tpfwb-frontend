/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { IFormListRestoreBlocker, IFormListRestoreChange } from '../../../../shared';

/** Words of a record restore, shared by the form-list history and the data browser. */
export interface IRestoreWords {
    before: string;
    after: string;
    empty: string;
    set: string;
    remove: string;
    noFile: string;
    language: string;
    fileUnavailable: string;
    blockedTitle: string;
    reasons: Record<IFormListRestoreBlocker['reason'], string>;
}

export const RESTORE_TEXT = {
    preview: 'What a restore would change',
    confirm: 'Restore',
    onlyPossible: 'Restore only what can be restored',
    blockedTitle: 'Some fields cannot be restored',
    nothing: 'The entry already matches this version.',
    fileUnavailable: 'file no longer available',
} as const;

export const RESTORE_BLOCKER_WORDS: Record<IFormListRestoreBlocker['reason'], string> = {
    field_missing: 'the field no longer exists',
    language_missing: 'the language no longer exists',
    file_unavailable: 'the file is no longer available',
    invalid_value: 'the value is no longer valid',
};

/** English words of the admin restore preview; `before` and `after` already end in a colon. */
export const ENGLISH_RESTORE_WORDS: IRestoreWords = {
    before: 'Before:',
    after: 'After:',
    empty: 'empty',
    set: 'Set',
    remove: 'Remove',
    noFile: 'empty',
    language: 'language',
    fileUnavailable: RESTORE_TEXT.fileUnavailable,
    blockedTitle: RESTORE_TEXT.blockedTitle,
    reasons: RESTORE_BLOCKER_WORDS,
};

export function restoreBlockerKey(fieldKey: string, languageId: number): string {
    return `${fieldKey}:${languageId}`;
}

/** Field keys of the dry-run changes that no blocker refuses (what a partial restore sends). */
export function restorableFieldKeys(
    changes: readonly IFormListRestoreChange[],
    blockers: readonly IFormListRestoreBlocker[],
): string[] {
    const blocked = new Set(blockers.map((blocker) => restoreBlockerKey(blocker.field_key, blocker.language_id)));
    return [...new Set(changes
        .filter((change) => !blocked.has(restoreBlockerKey(change.field_key, change.language_id)))
        .map((change) => change.field_key))];
}
