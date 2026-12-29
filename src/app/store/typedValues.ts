/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * What the forms of the page editor share: is something typed that is not saved, and what stays typed when the server
 * answers again (a condition set on the row, a change made elsewhere).
 */
type TValues = { [key: string]: unknown };

function isGroup(value: unknown): value is TValues {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Empty is empty, whether an editor says so with nothing, an empty text or an empty paragraph. */
function plain(value: unknown): string {
    if (value === undefined || value === null || value === '<p></p>') return '';
    return typeof value === 'string' ? value.replace(/\r\n/g, '\n') : JSON.stringify(value);
}

/** Whether both hold the same values. */
export function isSame(a: unknown, b: unknown): boolean {
    if (!isGroup(a) && !isGroup(b)) return plain(a) === plain(b);
    const left: TValues = isGroup(a) ? a : {};
    const right: TValues = isGroup(b) ? b : {};
    return [...new Set([...Object.keys(left), ...Object.keys(right)])].every((key) => isSame(left[key], right[key]));
}

/** The server's new values, with every value the person changed since `saved` still as typed. */
export function keepTyped<T>(fromServer: T, typed: T, saved: T): T {
    if (isSame(typed, saved)) return fromServer;
    if (!isGroup(fromServer) || !isGroup(typed)) return typed;
    const before: TValues = isGroup(saved) ? saved : {};
    const next: TValues = { ...fromServer };
    for (const [key, value] of Object.entries(typed)) {
        if (!isSame(value, before[key])) next[key] = keepTyped(fromServer[key], value, before[key]);
    }
    return next as T;
}
