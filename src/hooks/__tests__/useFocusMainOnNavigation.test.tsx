/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const route = vi.hoisted(() => ({ pathname: '/a' }));

vi.mock('next/navigation', () => ({
    usePathname: () => route.pathname,
}));

import { useFocusMainOnNavigation } from '../useFocusMainOnNavigation';

describe('useFocusMainOnNavigation', () => {
    beforeEach(() => {
        route.pathname = '/a';
        window.location.hash = '';
        document.body.innerHTML = '';
        const main = document.createElement('main');
        main.id = 'main-content';
        main.tabIndex = -1;
        document.body.appendChild(main);
    });

    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('moves the focus after a page change', () => {
        const { rerender } = renderHook(() => useFocusMainOnNavigation());
        route.pathname = '/b';
        rerender();
        expect(document.activeElement).toBe(document.getElementById('main-content'));
    });

    it('keeps the focus in a field', () => {
        const field = document.createElement('input');
        document.body.appendChild(field);
        field.focus();
        const { rerender } = renderHook(() => useFocusMainOnNavigation());
        route.pathname = '/b';
        rerender();
        expect(document.activeElement).toBe(field);
    });

    it('ignores the query', () => {
        const other = document.createElement('button');
        document.body.appendChild(other);
        other.focus();
        const { rerender } = renderHook(() => useFocusMainOnNavigation());
        window.history.replaceState(null, '', '/a?q=hello');
        rerender();
        expect(document.activeElement).toBe(other);
    });

    it('ignores the first render', () => {
        const other = document.createElement('button');
        document.body.appendChild(other);
        other.focus();
        renderHook(() => useFocusMainOnNavigation());
        expect(document.activeElement).toBe(other);
    });
});
