/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { afterEach, describe, expect, it } from 'vitest';
import { newSubmissionKey, submissionFingerprint } from '../submission-key.utils';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('newSubmissionKey', () => {
    const original = Object.getOwnPropertyDescriptor(Crypto.prototype, 'randomUUID')
        ?? Object.getOwnPropertyDescriptor(globalThis.crypto, 'randomUUID');

    afterEach(() => {
        if (original !== undefined) {
            Object.defineProperty(globalThis.crypto, 'randomUUID', original);
        }
    });

    it('makes a UUID without randomUUID', () => {
        Object.defineProperty(globalThis.crypto, 'randomUUID', {
            configurable: true,
            value: undefined,
        });
        expect(newSubmissionKey()).toMatch(UUID_V4);
    });
});

describe('submissionFingerprint', () => {
    it('is the same for the same names and values, and differs when a value changes', () => {
        const first = submissionFingerprint({
            page_id: 1,
            section_id: 10,
            form_data: { name: 'Ada' },
            submission_key: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        });
        const again = submissionFingerprint({
            submission_key: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
            form_data: { name: 'Ada' },
            section_id: 10,
            page_id: 1,
        });
        const changed = submissionFingerprint({
            page_id: 1,
            section_id: 10,
            form_data: { name: 'Grace' },
        });
        expect(first).toBe(again);
        expect(changed).not.toBe(first);
    });
});
