/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { requestCarriesSession } from '../proxy';
import { AUTH_COOKIE, REFRESH_COOKIE } from '../../../../config/server.config';

function requestWith(cookies: Record<string, string>): NextRequest {
    const req = new NextRequest('http://localhost/api/auth/user-data');
    for (const [name, value] of Object.entries(cookies)) {
        req.cookies.set(name, value);
    }
    return req;
}

describe('requestCarriesSession', () => {
    it('is false when the request has no cookies', () => {
        expect(requestCarriesSession(requestWith({}))).toBe(false);
    });

    it('is true when the request carries tpfwb_auth', () => {
        expect(requestCarriesSession(requestWith({ [AUTH_COOKIE]: 'token' }))).toBe(true);
    });

    it('is true when the request carries only the refresh cookie', () => {
        expect(requestCarriesSession(requestWith({ [REFRESH_COOKIE]: 'refresh' }))).toBe(true);
    });
});
