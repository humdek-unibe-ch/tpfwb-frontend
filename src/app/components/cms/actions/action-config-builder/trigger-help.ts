/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Help texts of the action trigger select (F395). A form-list save sends
 * `finished`; `started` is sent by plugins, never by a form save.
 */
export const RECORD_TRIGGER_HELP: Readonly<Record<'finished' | 'started' | 'updated' | 'deleted', string>> = {
    finished: 'Finished: every save of a form or list entry (new and edited)',
    started: 'Started: sent by plugins such as surveys when someone begins; a form save never sends it',
    updated: 'Updated: changes that are not a full save (quick actions, restores, jobs)',
    deleted: 'Deleted: an entry was deleted',
};

export const RECORD_TRIGGER_HELP_LINES: readonly string[] = [
    RECORD_TRIGGER_HELP.finished,
    RECORD_TRIGGER_HELP.started,
    RECORD_TRIGGER_HELP.updated,
    RECORD_TRIGGER_HELP.deleted,
];

/** Help of the current record trigger, or undefined for other triggers. */
export function recordTriggerHelp(code: string | null | undefined): string | undefined {
    if (code === 'finished' || code === 'started' || code === 'updated' || code === 'deleted') {
        return RECORD_TRIGGER_HELP[code];
    }
    return undefined;
}
