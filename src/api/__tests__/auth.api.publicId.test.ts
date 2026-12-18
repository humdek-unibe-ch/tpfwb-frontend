/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getMock, postMock } = vi.hoisted(() => ({
    getMock: vi.fn(),
    postMock: vi.fn(),
}));

vi.mock('../base.api', () => ({
    permissionAwareApiClient: { get: getMock, post: postMock },
}));

import { AuthApi } from '../auth.api';
import { API_CONFIG } from '../../config/api.config';

const CHALLENGE = '3f2b8c1e-9d4a-4b7e-8f21-0c6d5a4e3b19';

describe('AuthApi public-id auth contracts (D313)', () => {
    beforeEach(() => {
        getMock.mockReset();
        postMock.mockReset();
        getMock.mockResolvedValue({ data: { data: { token_valid: true } } });
        postMock.mockResolvedValue({ data: { status: 200, message: 'OK', error: null } });
    });

    it('GETs /validate/<token> with no user id in the path', async () => {
        await AuthApi.validateToken('tok');

        expect(getMock).toHaveBeenCalledWith(API_CONFIG.ENDPOINTS.USER_VALIDATE_TOKEN, 'tok');
        expect(API_CONFIG.ENDPOINTS.USER_VALIDATE_TOKEN.route('tok')).toBe('/validate/tok');
        expect(API_CONFIG.ENDPOINTS.USER_VALIDATE_TOKEN.route('tok')).not.toMatch(/user|id_users/);
    });

    it('POSTs /auth/reset-password with {token, password} and no id_users', async () => {
        await AuthApi.resetPassword('tok-abc', 'NewSecret123');

        expect(postMock).toHaveBeenCalledWith(API_CONFIG.ENDPOINTS.AUTH_RESET_PASSWORD, {
            token: 'tok-abc',
            password: 'NewSecret123',
        });
        const body = postMock.mock.calls[0]?.[1] as Record<string, unknown>;
        expect(body).not.toHaveProperty('id_users');
    });

    it('POSTs /auth/two-factor-verify with {challenge, code} and no id_users', async () => {
        await AuthApi.verifyTwoFactor({ challenge: CHALLENGE, code: '123456' });

        expect(postMock).toHaveBeenCalledWith(API_CONFIG.ENDPOINTS.TWO_FACTOR_VERIFY, {
            challenge: CHALLENGE,
            code: '123456',
        });
        const body = postMock.mock.calls[0]?.[1] as Record<string, unknown>;
        expect(body).not.toHaveProperty('id_users');
    });
});
