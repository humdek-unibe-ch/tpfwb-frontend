/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

/**
 * The 2FA challenge keeps its pending state in `sessionStorage` (the opaque
 * login challenge plus the 10-minute expiry timer). Abandoning the challenge via
 * "Back to Login" must clear that state: leaving the challenge behind resumes the
 * PREVIOUS challenge on a later visit, and a stale timer makes the next
 * attempt start part-expired.
 */
const CHALLENGE = '3f2b8c1e-9d4a-4b7e-8f21-0c6d5a4e3b19';

const { pushMock, searchParamsState } = vi.hoisted(() => ({
    pushMock: vi.fn(),
    searchParamsState: { redirectTo: null as string | null, challenge: null as string | null },
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: pushMock, replace: vi.fn(), prefetch: vi.fn() }),
    useSearchParams: () => ({
        get: (name: string) => {
            if (name === 'redirectTo') return searchParamsState.redirectTo;
            if (name === 'challenge') return searchParamsState.challenge;
            return null;
        },
    }),
}));
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }));
vi.mock('../../api/auth.api', () => ({ AuthApi: { verifyTwoFactor: vi.fn() } }));

import { useTwoFactorAuth, TWO_FACTOR_CONSTANTS } from '../useTwoFactorAuth';
import { AuthApi } from '../../api/auth.api';
import { notifications } from '@mantine/notifications';

const { TIMER_KEY, TIMER_LAST_UPDATE_KEY, TIMER_FRESH_LOGIN_KEY, CHALLENGE_KEY } = TWO_FACTOR_CONSTANTS;

describe('useTwoFactorAuth', () => {
    beforeEach(() => {
        pushMock.mockClear();
        searchParamsState.redirectTo = null;
        searchParamsState.challenge = null;
        sessionStorage.clear();
        vi.mocked(AuthApi.verifyTwoFactor).mockReset();
    });

    afterEach(() => {
        sessionStorage.clear();
    });

    it('clears the pending challenge state when the user abandons 2FA via "Back to Login"', () => {
        sessionStorage.setItem(CHALLENGE_KEY, CHALLENGE);
        sessionStorage.setItem(TIMER_KEY, '120');
        sessionStorage.setItem(TIMER_LAST_UPDATE_KEY, String(Date.now()));
        sessionStorage.setItem(TIMER_FRESH_LOGIN_KEY, 'true');

        const { result } = renderHook(() => useTwoFactorAuth());

        act(() => {
            result.current.goToLogin();
        });

        // No leftovers: a later visit must not resume the previous challenge, and
        // the next attempt must start from a full timer.
        expect(sessionStorage.getItem(CHALLENGE_KEY)).toBeNull();
        expect(sessionStorage.getItem(TIMER_KEY)).toBeNull();
        expect(sessionStorage.getItem(TIMER_LAST_UPDATE_KEY)).toBeNull();
        expect(sessionStorage.getItem(TIMER_FRESH_LOGIN_KEY)).toBeNull();
        expect(pushMock).toHaveBeenCalledWith('/login');
    });

    it('sends a verified user to the same-site redirectTo target', async () => {
        sessionStorage.setItem(CHALLENGE_KEY, CHALLENGE);
        searchParamsState.redirectTo = '/admin/pages?page=2';
        vi.mocked(AuthApi.verifyTwoFactor).mockResolvedValueOnce(
            {} as Awaited<ReturnType<typeof AuthApi.verifyTwoFactor>>,
        );
        const { result } = renderHook(() => useTwoFactorAuth());

        await act(async () => {
            await result.current.submitCode(['1', '2', '3', '4', '5', '6']);
        });

        expect(pushMock).toHaveBeenCalledWith('/admin/pages?page=2');
    });

    // Critical: a crafted `/two-factor-authentication?redirectTo=https://evil.example`
    // link sent a user who had just entered their code to the attacker's site.
    it.each([
        ['an absolute URL', 'https://evil.example/phish'],
        ['a protocol-relative URL', '//evil.example'],
        ['a slash-backslash host', '/\\evil.example'],
        ['a javascript: URL', 'javascript:alert(1)'],
    ])('never follows %s after a verified code', async (_label, target) => {
        sessionStorage.setItem(CHALLENGE_KEY, CHALLENGE);
        searchParamsState.redirectTo = target;
        vi.mocked(AuthApi.verifyTwoFactor).mockResolvedValueOnce(
            {} as Awaited<ReturnType<typeof AuthApi.verifyTwoFactor>>,
        );
        const { result } = renderHook(() => useTwoFactorAuth());

        await act(async () => {
            await result.current.submitCode(['1', '2', '3', '4', '5', '6']);
        });

        expect(pushMock).toHaveBeenCalledTimes(1);
        expect(pushMock).toHaveBeenCalledWith('/home');
    });

    it('shows the wait time instead of "Invalid code" when 2FA attempts are rate-limited (429)', async () => {
        sessionStorage.setItem(CHALLENGE_KEY, CHALLENGE);
        vi.mocked(AuthApi.verifyTwoFactor).mockRejectedValueOnce({
            response: { status: 429, data: { data: { retry_after: 120 } } },
        });
        const { result } = renderHook(() =>
            useTwoFactorAuth({ rateLimitMessage: 'Zu viele Versuche. Bitte in {minutes} Min. erneut versuchen.' }),
        );

        await act(async () => {
            await result.current.submitCode(['1', '2', '3', '4', '5', '6']);
        });

        expect(result.current.errorMessage).toBe('Zu viele Versuche. Bitte in 2 Min. erneut versuchen.');
        expect(vi.mocked(notifications.show)).toHaveBeenCalledWith(
            expect.objectContaining({ message: 'Zu viele Versuche. Bitte in 2 Min. erneut versuchen.', color: 'orange' }),
        );
    });

    it('verifies with the challenge', async () => {
        searchParamsState.challenge = CHALLENGE;
        vi.mocked(AuthApi.verifyTwoFactor).mockResolvedValueOnce(
            {} as Awaited<ReturnType<typeof AuthApi.verifyTwoFactor>>,
        );
        const { result } = renderHook(() => useTwoFactorAuth());

        await act(async () => {
            await result.current.submitCode(['1', '2', '3', '4', '5', '6']);
        });

        expect(AuthApi.verifyTwoFactor).toHaveBeenCalledWith({ challenge: CHALLENGE, code: '123456' });
        expect(AuthApi.verifyTwoFactor).toHaveBeenCalledTimes(1);
        const payload = vi.mocked(AuthApi.verifyTwoFactor).mock.calls[0]?.[0];
        expect(payload).not.toHaveProperty('id_users');
        expect(JSON.stringify(payload)).not.toContain('user=');
        expect(sessionStorage.getItem(CHALLENGE_KEY)).toBe(CHALLENGE);
    });
});
