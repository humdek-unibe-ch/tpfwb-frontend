/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * One id per opened form (contract C1). A repeat of a stored key by the same
 * owner in the same form returns the stored record; the fingerprint tells a
 * later try with changed values from a retry of the same send.
 */

export interface ISubmissionAttempt {
    key: string;
    fingerprint: string | null;
}

/**
 * The version a create writes. The answer to a repeat names the current version,
 * which may already hold another person's change (rule 2.13).
 */
export const CREATED_RECORD_VERSION = 1;

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** UUID v4 in lower case. A page without HTTPS has no `crypto.randomUUID`. */
export function newSubmissionKey(): string {
    const webCrypto = globalThis.crypto;
    if (webCrypto !== undefined && typeof webCrypto.randomUUID === 'function') {
        return webCrypto.randomUUID().toLowerCase();
    }
    const bytes = new Uint8Array(16);
    webCrypto.getRandomValues(bytes);
    bytes[6] = (bytes[6]! & 0x0f) | 0x40;
    bytes[8] = (bytes[8]! & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    const key = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    return UUID_V4.test(key) ? key : key.toLowerCase();
}

function filePart(file: File): { name: string; size: number; lastModified: number } {
    return { name: file.name, size: file.size, lastModified: file.lastModified };
}

function stableValue(value: unknown): unknown {
    if (value instanceof File) {
        return filePart(value);
    }
    if (Array.isArray(value)) {
        return value.map(stableValue);
    }
    if (value !== null && typeof value === 'object') {
        const source = value as Record<string, unknown>;
        const out: Record<string, unknown> = {};
        for (const name of Object.keys(source).sort()) {
            if (name === 'submission_key') {
                continue;
            }
            out[name] = stableValue(source[name]);
        }
        return out;
    }
    return value;
}

/**
 * A stable JSON of names and values. A file counts by name, size and last
 * change. `submission_key` is left out so the fingerprint describes the typed
 * form, not the id of this attempt.
 */
export function submissionFingerprint(body: object | FormData): string {
    if (body instanceof FormData) {
        const parts: Array<[string, unknown]> = [];
        body.forEach((value, name) => {
            if (name === 'submission_key') {
                return;
            }
            parts.push([name, value instanceof File ? filePart(value) : String(value)]);
        });
        parts.sort((left, right) => {
            if (left[0] !== right[0]) {
                return left[0] < right[0] ? -1 : 1;
            }
            return JSON.stringify(left[1]).localeCompare(JSON.stringify(right[1]));
        });
        return JSON.stringify(parts);
    }
    return JSON.stringify(stableValue(body));
}
