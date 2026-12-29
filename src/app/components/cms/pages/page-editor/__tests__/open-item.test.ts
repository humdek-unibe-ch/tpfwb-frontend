/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it } from 'vitest';
import { openItemAddress, readOpenItem } from '../open-item';

describe('the address of the page editor', () => {
    it.each([[null, '/admin/pages/my%20page'], ['page', '/admin/pages/my%20page/settings'], [12, '/admin/pages/my%20page/12']] as const)(
        'names %s and is read back', (open, address) => {
            expect(openItemAddress('my page', open)).toBe(address);
            expect(readOpenItem(address)).toEqual({ keyword: 'my page', open });
        },
    );

    it('names no page on the list of pages, and nothing open for an unknown word', () => {
        expect(readOpenItem('/admin/pages')).toEqual({ keyword: null, open: null });
        expect(readOpenItem('/admin/pages/home/other')).toEqual({ keyword: 'home', open: null });
    });
});
