/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { permissionAwareApiClient } from './base.api';
import { API_CONFIG } from '../config/api.config';
import { CSRF_COOKIE } from '../config/cookie-names';
import { readCookieValue } from '../utils/auth.utils';
import type {
    IActivityEventInput,
    IActivityEventsData,
    IActivityEventsResponse,
    IActivityPreferenceRequest,
    IActivityPreferenceResponse,
    IUserActivity,
} from '../shared';

export type TActivitySendResult =
    | { settled: true }
    | { settled: false; retry: true }
    | { settled: false; retry: false };

/**
 * POST /activity/events. A 2xx settles the batch (remove it). Network / 5xx / 429
 * keep it for retry. Other 4xx remove it (can never succeed).
 */
export async function sendActivity(events: IActivityEventInput[]): Promise<TActivitySendResult> {
    if (events.length === 0) {
        return { settled: true };
    }
    try {
        const response = await permissionAwareApiClient.post<IActivityEventsResponse>(
            API_CONFIG.ENDPOINTS.ACTIVITY_EVENTS_SEND,
            { events },
        );
        const status = response.status;
        if (status >= 200 && status < 300) {
            void (response.data.data as IActivityEventsData | undefined);
            return { settled: true };
        }
        if (status === 429 || status >= 500) {
            return { settled: false, retry: true };
        }
        return { settled: false, retry: false };
    } catch (err) {
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (status == null) {
            return { settled: false, retry: true };
        }
        if (status === 429 || status >= 500) {
            return { settled: false, retry: true };
        }
        if (status === 401) {
            return { settled: false, retry: true };
        }
        return { settled: false, retry: false };
    }
}

/** Send with `keepalive` on pagehide (no axios). */
export function sendActivityKeepalive(events: IActivityEventInput[]): void {
    if (events.length === 0 || typeof window === 'undefined') {
        return;
    }
    const route = typeof API_CONFIG.ENDPOINTS.ACTIVITY_EVENTS_SEND.route === 'string'
        ? API_CONFIG.ENDPOINTS.ACTIVITY_EVENTS_SEND.route
        : '/activity/events';
    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Client-Type': 'web',
    };
    // Double-submit CSRF: same cookie the Axios client reads for mutations.
    const csrf = readCookieValue(CSRF_COOKIE);
    if (csrf) {
        headers['X-CSRF-Token'] = csrf;
    }
    void fetch(`/api${route}`, {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ events }),
        keepalive: true,
    });
}

export async function setActivityPreference(share: boolean): Promise<IUserActivity> {
    const body: IActivityPreferenceRequest = { share };
    const response = await permissionAwareApiClient.put<IActivityPreferenceResponse>(
        API_CONFIG.ENDPOINTS.AUTH_ACTIVITY_PREFERENCE,
        body,
    );
    return response.data.data;
}
