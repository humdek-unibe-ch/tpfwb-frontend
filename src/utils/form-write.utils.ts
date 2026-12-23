/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { asRecordVersion, isPublicId } from '../shared';

/**
 * Helpers of the write requests (`POST /forms/submit`, `PUT /forms/update`,
 * `DELETE /forms/delete`, quick actions, restore) that do not need React.
 *
 * The server judges a write by the page version the person is looking at: the
 * published one, or the draft when the page was asked for with `preview`. A client
 * names the draft exactly when it shows the draft, and never decides what the draft
 * allows; the rules stay on the server.
 */

/** Field name the server reads for entry on behalf of a participant (contract C6). */
export const ON_BEHALF_OF_FIELD = 'on_behalf_of';
/** Retired field; a body that still names it is refused by the server. Kept only so a retry never resends it. */
export const ON_BEHALF_OF_USER_ID_FIELD = ON_BEHALF_OF_FIELD;

/** Add `preview` to a JSON write body when the person looks at the draft. */
export function withPreview<T extends object>(body: T, preview: boolean): T & { preview?: boolean } {
    return preview ? { ...body, preview: true } : body;
}

/**
 * Add `preview` to a multipart write when the person looks at the draft. Returns a copy: a
 * retried request must not find the field of an earlier attempt, and the caller's form data
 * stays what the person sent.
 */
export function withPreviewFormData(body: FormData, preview: boolean): FormData {
    if (!preview) {
        return body;
    }
    const copy = new FormData();
    body.forEach((value, key) => {
        if (key !== 'preview') {
            copy.append(key, value);
        }
    });
    copy.append('preview', '1');
    return copy;
}

/**
 * Whole participant id for a write, or `undefined` when the save is for the caller (Myself /
 * no picker). Malformed values are never sent.
 */
export function onBehalfUserIdForWrite(participantId: string | null | undefined): string | undefined {
    if (typeof participantId === 'string' && isPublicId(participantId)) {
        return participantId;
    }
    return undefined;
}

/** Add or replace `on_behalf_of` on a JSON body. */
export function withOnBehalfJson<T extends object>(
    body: T,
    participantId: string | null | undefined,
): T & { on_behalf_of?: string } {
    const userId = onBehalfUserIdForWrite(participantId);
    if (userId === undefined) {
        return body;
    }
    return { ...body, [ON_BEHALF_OF_FIELD]: userId };
}

/**
 * Add or replace `on_behalf_of` as a multipart text part (alongside file parts).
 * Returns a copy so retries do not stack duplicate fields.
 */
export function withOnBehalfFormData(body: FormData, participantId: string | null | undefined): FormData {
    const userId = onBehalfUserIdForWrite(participantId);
    if (userId === undefined) {
        return body;
    }
    const copy = new FormData();
    body.forEach((value, key) => {
        if (key !== ON_BEHALF_OF_FIELD && key !== 'on_behalf_of_user_id') {
            copy.append(key, value);
        }
    });
    copy.append(ON_BEHALF_OF_FIELD, userId);
    return copy;
}

/** The `prompt` of the page URL when it is a public id (F421); otherwise absent. */
export function promptFromPageUrl(): string | undefined {
    if (typeof window === 'undefined') {
        return undefined;
    }
    const prompt = new URLSearchParams(window.location.search).get('prompt') ?? '';
    return isPublicId(prompt) ? prompt : undefined;
}

/** Add `prompt` to a JSON write body when the page URL names a public id. */
export function withPromptJson<T extends object>(body: T): T & { prompt?: string } {
    const prompt = promptFromPageUrl();
    return prompt === undefined ? body : { ...body, prompt };
}

/** Add `prompt` as a multipart text part when the page URL names a public id. */
export function withPromptFormData(body: FormData): FormData {
    const prompt = promptFromPageUrl();
    if (prompt === undefined) {
        return body;
    }
    const copy = new FormData();
    body.forEach((value, key) => {
        if (key !== 'prompt') {
            copy.append(key, value);
        }
    });
    copy.append('prompt', prompt);
    return copy;
}

/** Field name of the opened-form id (contract C1). */
export const SUBMISSION_KEY_FIELD = 'submission_key';

/** Add or replace `submission_key` on a JSON create body. */
export function withSubmissionKeyJson<T extends object>(
    body: T,
    key: string,
): T & { submission_key: string } {
    return { ...body, [SUBMISSION_KEY_FIELD]: key };
}

/**
 * Add or replace `submission_key` as a multipart text part.
 * Returns a copy so retries do not stack duplicate fields.
 */
export function withSubmissionKeyFormData(body: FormData, key: string): FormData {
    const copy = new FormData();
    body.forEach((value, name) => {
        if (name !== SUBMISSION_KEY_FIELD) {
            copy.append(name, value);
        }
    });
    copy.append(SUBMISSION_KEY_FIELD, key);
    return copy;
}

/**
 * The version of a record a page offers, from a value of the page payload (a number, digits, or a
 * `{ content }` field of a section). `null` when the page offered none: the caller then cannot
 * save or delete the record, because the server refuses a write that names no version.
 */
export function offeredRecordVersion(value: unknown): number | null {
    if (value !== null && typeof value === 'object' && 'content' in value) {
        return asRecordVersion((value as { content?: unknown }).content);
    }
    return asRecordVersion(value);
}