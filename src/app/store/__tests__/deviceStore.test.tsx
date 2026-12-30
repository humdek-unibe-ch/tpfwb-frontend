/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { DEVICE_COOKIES } from '../../../config/cookie-names';
import { setPageEditorTreeWidth, usePageEditorTreeWidth } from '../../../store/inspectorStore';
import { readCookieValue } from '../../../utils/auth.utils';
import { AdminDateTime } from '../../components/cms/shared/admin-date-time/AdminDateTime';
import { MantineProvider } from '@mantine/core';
import { createDeviceStore, DeviceCookiesProvider, readFlags, resetDeviceStores, type TDeviceCookies } from '../deviceStore';

function Width() {
    return <p>{usePageEditorTreeWidth()}</p>;
}

/** What the server draws for a browser with these cookies. */
function serverDraws(cookies: TDeviceCookies, node: React.ReactNode): string {
    return renderToString(<MantineProvider><DeviceCookiesProvider value={cookies}>{node}</DeviceCookiesProvider></MantineProvider>);
}

describe('what a device remembers', () => {
    beforeEach(() => resetDeviceStores());

    it('is in the picture the server draws', () => {
        expect(serverDraws({ tree: '700' }, <Width />)).toContain('<p>700</p>');
        expect(serverDraws({}, <Width />)).toContain('<p>480</p>');
        expect(serverDraws({ tree: '{x' }, <Width />)).toContain('<p>480</p>');
    });

    it('is a time zone too, so a date does not change after the first picture', () => {
        const time = <AdminDateTime value="2025-12-04T13:05:00Z" />;
        expect(serverDraws({ zone: '"Europe/Zurich"' }, time)).toContain('4 Dec 2025, 14:05');
        expect(serverDraws({ zone: '"Nowhere/Land"' }, time)).toContain('4 Dec 2025, 13:05 UTC');
    });

    it('is written to the cookie the server reads', () => {
        setPageEditorTreeWidth(612.4);
        expect(readCookieValue(DEVICE_COOKIES.tree)).toBe('612');
    });

    it('stays small: the oldest entries go first', () => {
        const store = createDeviceStore('tiles', readFlags);
        store.set(Object.fromEntries(Array.from({ length: 200 }, (_, index) => [`screen-${index}`, true])));
        const kept = readCookieValue(DEVICE_COOKIES.tiles) ?? '';
        expect(encodeURIComponent(kept).length).toBeLessThanOrEqual(1200);
        expect(kept).toContain('screen-199');
        expect(kept).not.toContain('"screen-0"');
    });
});
