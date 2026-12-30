/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

/**
 * What the admin remembers per device about how a screen is laid out: widths, folds, columns (D104). It is kept in
 * cookies, because the server draws the first picture and must know it: what the server shows is final (rule 12.10).
 * `resolveDeviceCookiesSSR` reads the cookies, `DeviceCookiesProvider` hands them down for the server's draw and the
 * first one in the browser; from then on the store itself answers.
 *
 * Only for looks, never for personal data: cookies travel with every request, so each one stays small.
 */

import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { DEVICE_COOKIES, LONG_LIVED_COOKIE_MAX_AGE, type TDeviceCookie } from '../../config/cookie-names';
import { readCookieValue, writeBrowserCookie } from '../../utils/auth.utils';

/** The JSON of each device cookie that is set. */
export type TDeviceCookies = Partial<Record<TDeviceCookie, string>>;

/** Longest value of one cookie, encoded. All of them together stay well below the 8 kB servers accept. */
const MAX_LENGTH = 1200;

const DeviceCookiesContext = createContext<TDeviceCookies>({});

export function DeviceCookiesProvider({ value, children }: { value: TDeviceCookies; children: ReactNode }) {
    // The next page load is drawn in this browser's time zone (`AdminDateTime`).
    useEffect(() => {
        const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
        writeBrowserCookie(DEVICE_COOKIES.zone, encodeURIComponent(JSON.stringify(timeZone)), LONG_LIVED_COOKIE_MAX_AGE);
    }, []);
    return <DeviceCookiesContext.Provider value={value}>{children}</DeviceCookiesContext.Provider>;
}

function parse(raw: string | null | undefined): unknown {
    try {
        return JSON.parse(raw ?? 'null');
    } catch {
        return null;
    }
}

/** The browser's time zone as the server knows it, or null before the first visit. */
export function useDeviceTimeZone(): string | null {
    const raw = useContext(DeviceCookiesContext).zone;
    return useMemo(() => {
        const zone = parse(raw);
        if (typeof zone !== 'string') return null;
        try {
            return new Intl.DateTimeFormat('en', { timeZone: zone }).resolvedOptions().timeZone;
        } catch {
            return null;
        }
    }, [raw]);
}

/** Drops the oldest entries of a list or a record until the value fits into its cookie. */
function encodeToFit(value: unknown): string {
    let rest = value;
    let encoded = encodeURIComponent(JSON.stringify(rest));
    while (encoded.length > MAX_LENGTH && typeof rest === 'object' && rest !== null) {
        rest = Array.isArray(rest) ? rest.slice(1) : Object.fromEntries(Object.entries(rest).slice(1));
        encoded = encodeURIComponent(JSON.stringify(rest));
    }
    return encoded;
}

export interface IDeviceStore<T> {
    /** `select` returns a part of the value, never a new object. */
    use: <S>(select: (value: T) => S) => S;
    get: () => T;
    set: (value: T) => void;
}

const resets: Array<() => void> = [];

/** `read` turns whatever the cookie holds, also nothing or something broken, into a valid value. */
export function createDeviceStore<T>(key: TDeviceCookie, read: (stored: unknown) => T): IDeviceStore<T> {
    const listeners = new Set<() => void>();
    let current: { value: T } | null = null;

    const get = (): T => (current ??= { value: read(parse(readCookieValue(DEVICE_COOKIES[key]))) }).value;
    const subscribe = (listener: () => void) => {
        listeners.add(listener);
        return () => void listeners.delete(listener);
    };
    resets.push(() => {
        current = null;
        writeBrowserCookie(DEVICE_COOKIES[key], '', 0);
    });

    return {
        get,
        set: (value) => {
            current = { value };
            writeBrowserCookie(DEVICE_COOKIES[key], encodeToFit(value), LONG_LIVED_COOKIE_MAX_AGE);
            listeners.forEach((listener) => listener());
        },
        use: (select) => {
            const raw = useContext(DeviceCookiesContext)[key];
            const fromServer = useMemo(() => read(parse(raw)), [raw]);
            return useSyncExternalStore(subscribe, () => select(get()), () => select(fromServer));
        },
    };
}

/** For tests: a browser that remembers nothing. */
export function resetDeviceStores(): void {
    resets.forEach((reset) => reset());
}

/** Reads a record of yes and no; anything else in it is dropped. */
export function readFlags(stored: unknown): Record<string, boolean> {
    if (typeof stored !== 'object' || stored === null || Array.isArray(stored)) return {};
    return Object.fromEntries(Object.entries(stored).filter((entry): entry is [string, boolean] => typeof entry[1] === 'boolean'));
}
