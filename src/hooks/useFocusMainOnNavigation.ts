/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

function focusIsInsideDialogOrField(): boolean {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || active === document.body) {
        return false;
    }
    if (active.closest('[role="dialog"], dialog')) {
        return true;
    }
    const tag = active.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        return true;
    }
    return active.isContentEditable;
}

/**
 * After a client-side page change, move keyboard focus to `#main-content`.
 * The first render is skipped. A change of the query string alone does not
 * move focus. Focus stays put when a dialog or a form field holds it, or
 * when the address has a hash.
 */
export function useFocusMainOnNavigation(): void {
    const pathname = usePathname();
    const lastPathname = useRef<string | null>(null);

    useEffect(() => {
        if (lastPathname.current === null) {
            lastPathname.current = pathname;
            return;
        }
        if (lastPathname.current === pathname) {
            return;
        }
        lastPathname.current = pathname;

        if (typeof window !== 'undefined' && window.location.hash) {
            return;
        }
        if (focusIsInsideDialogOrField()) {
            return;
        }

        const main = document.getElementById('main-content');
        main?.focus({ preventScroll: true });
    }, [pathname]);
}
