/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { formatListCell, isFileCell } from '../form-list.utils';

describe('form list file / image cells (contract 2)', () => {
    it('recognises the server files wrapper and never a bare array', () => {
        expect(isFileCell({ files: [{ index: 0, name: 'a.pdf', url: '/lists/1/records/4a3c9d2e-0e5b-4c8f-9a32-1d7e6b5f4c20/files/doc?page_id=3&index=0' }] })).toBe(true);
        expect(isFileCell([{ index: 0, name: 'a.pdf', url: '/x' }] as never)).toBe(false);
        expect(isFileCell('uploads/form-files/x')).toBe(false);
        expect(formatListCell({ files: [{ index: 0, name: 'a.pdf', url: '/x' }] }, 'file')).toBe('');
    });
});
