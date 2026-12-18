/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import {
    ON_BEHALF_OF_FIELD,
    onBehalfUserIdForWrite,
    promptFromPageUrl,
    withOnBehalfFormData,
    withOnBehalfJson,
    withPromptJson,
} from '../form-write.utils';

const PARTICIPANT = '3f2b8c1e-9d4a-4b7e-8f21-0c6d5a4e3b19';
const PROMPT = '4a3c9d2e-0e5b-4c8f-9a32-1d7e6b5f4c20';

describe('form write on behalf (C6)', () => {
    it('adds on_behalf_of to JSON and multipart', () => {
        expect(withOnBehalfJson({ page_id: 1 }, PARTICIPANT)).toEqual({ page_id: 1, on_behalf_of: PARTICIPANT });
        expect(withOnBehalfJson({ page_id: 1 }, null)).toEqual({ page_id: 1 });
        const fd = new FormData();
        fd.append('page_id', '1');
        const out = withOnBehalfFormData(fd, PARTICIPANT);
        expect(out.get(ON_BEHALF_OF_FIELD)).toBe(PARTICIPANT);
        expect(out.get('on_behalf_of_user_id')).toBeNull();
    });

    it('rejects ids that are not a public id', () => {
        expect(onBehalfUserIdForWrite('42')).toBeUndefined();
        expect(onBehalfUserIdForWrite('not-a-uuid')).toBeUndefined();
    });

    it('sends prompt from the page URL when it is a public id', () => {
        window.history.replaceState(null, '', `/forms?prompt=${PROMPT}`);
        expect(promptFromPageUrl()).toBe(PROMPT);
        expect(withPromptJson({ page_id: 1 })).toEqual({ page_id: 1, prompt: PROMPT });
        window.history.replaceState(null, '', '/forms?prompt=42');
        expect(promptFromPageUrl()).toBeUndefined();
        expect(withPromptJson({ page_id: 1 })).toEqual({ page_id: 1 });
    });
});
