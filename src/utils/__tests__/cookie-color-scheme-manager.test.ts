/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { afterEach, describe, expect, it } from 'vitest';
import { COLOR_SCHEME_COOKIE } from '../../config/cookie-names';
import { cookieColorSchemeManager } from '../cookie-color-scheme-manager';

describe('cookieColorSchemeManager', () => {
    afterEach(() => {
        document.cookie = `${COLOR_SCHEME_COOKIE}=; path=/; max-age=0`;
    });

    it('starts from what the server resolved, not from an older cookie', () => {
        document.cookie = `${COLOR_SCHEME_COOKIE}=light; path=/`;
        expect(cookieColorSchemeManager('dark').get('auto')).toBe('dark');
    });

    it('reads the cookie when the server resolved nothing', () => {
        document.cookie = `${COLOR_SCHEME_COOKIE}=light; path=/`;
        expect(cookieColorSchemeManager().get('auto')).toBe('light');
    });
});
