/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Global Vitest setup: jest-dom matchers, jsdom polyfills required by
 * Mantine, and the MSW server lifecycle.
 */
import '@testing-library/jest-dom/vitest';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { server } from './msw/server';

// Node 26+ may leave `localStorage` undefined in jsdom unless `--localstorage-file`
// is set; several admin tests and Zustand persist need a working Storage.
if (typeof globalThis.localStorage === 'undefined' || typeof globalThis.localStorage?.clear !== 'function') {
    const store = new Map<string, string>();
    const storage: Storage = {
        get length() {
            return store.size;
        },
        clear: () => {
            store.clear();
        },
        getItem: (key) => (store.has(key) ? store.get(key)! : null),
        key: (index) => [...store.keys()][index] ?? null,
        removeItem: (key) => {
            store.delete(key);
        },
        setItem: (key, value) => {
            store.set(key, String(value));
        },
    };
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
    if (typeof window !== 'undefined') {
        Object.defineProperty(window, 'localStorage', { configurable: true, value: storage });
    }
}

// --- jsdom polyfills Mantine relies on -------------------------------------
if (typeof window !== 'undefined') {
    const nativeMatchMedia = window.matchMedia?.bind(window);
    window.matchMedia = (query: string): MediaQueryList => {
        const list = nativeMatchMedia
            ? nativeMatchMedia(query)
            : ({
                matches: false,
                media: query,
                onchange: null,
            } as MediaQueryList);
        if (typeof list.addEventListener !== 'function') {
            list.addEventListener = () => {};
            list.removeEventListener = () => {};
        }
        if (typeof list.addListener !== 'function') {
            list.addListener = () => {};
            list.removeListener = () => {};
        }
        if (typeof list.dispatchEvent !== 'function') {
            list.dispatchEvent = () => false;
        }
        return list;
    };

    if (!HTMLElement.prototype.scrollIntoView) {
        HTMLElement.prototype.scrollIntoView = () => {};
    }

    // jsdom 31 clips overflow and can give a 0-size box, which drops the text of
    // a Mantine option from its accessible name.
    if (typeof document !== 'undefined' && !document.getElementById('tpfwb-jsdom-a11y')) {
        const style = document.createElement('style');
        style.id = 'tpfwb-jsdom-a11y';
        style.textContent = `
            [data-scrollarea-viewport] {
                overflow: visible !important;
                max-height: none !important;
                height: auto !important;
            }
        `;
        document.head.appendChild(style);
    }
}

class ResizeObserverStub {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;

// Mantine's autosize Textarea subscribes to `document.fonts` to re-measure
// after webfonts load; jsdom ships no FontFaceSet, so it would throw on mount.
if (typeof document !== 'undefined' && !document.fonts) {
    Object.defineProperty(document, 'fonts', {
        configurable: true,
        value: {
            addEventListener: () => {},
            removeEventListener: () => {},
        },
    });
}

// --- MSW: enforce "no real outbound" (canonical Testing Rule 30) -----------
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
