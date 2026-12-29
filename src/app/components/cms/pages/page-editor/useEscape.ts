/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { useEffect, useEffectEvent, useRef } from 'react';

/** Whether something that matches is drawn; a closed Mantine list stays in the document with `display: none`. */
function isDrawn(selector: string): boolean {
    return [...document.querySelectorAll(selector)].some((element) => !element.closest('[style*="display: none"]'));
}

/**
 * Esc closes only the top layer: `onEscape` runs unless something above (`above`, a selector) is open or the key was
 * taken already. Looked up before anybody else hears the key, because a layer above may be gone right after it.
 */
export function useEscape(onEscape: (() => void) | undefined, above: string): void {
    const isCoveredRef = useRef(false);
    const isActive = onEscape !== undefined;
    const close = useEffectEvent((event: KeyboardEvent) => {
        if (event.key !== 'Escape' || event.defaultPrevented || isCoveredRef.current) return;
        event.preventDefault();
        onEscape?.();
    });

    useEffect(() => {
        if (!isActive) return undefined;
        const look = (event: KeyboardEvent) => {
            if (event.key === 'Escape') isCoveredRef.current = isDrawn(above);
        };
        const handleKey = (event: KeyboardEvent) => close(event);
        window.addEventListener('keydown', look, true);
        window.addEventListener('keydown', handleKey);
        return () => {
            window.removeEventListener('keydown', look, true);
            window.removeEventListener('keydown', handleKey);
        };
    }, [isActive, above]);
}
