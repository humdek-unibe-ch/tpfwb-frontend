/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { pagePromptFromSearch, setWebHostServices } from '@tpfwb/shared/plugin-sdk';
import { ManagedUsersApi } from '../../../../api/frontend/managed-users.api';
import { gatedRealtimeHost } from '../../../../utils/realtimeHost';

/**
 * Registers web host bridges for plugins (SDK 0.3.0+, C6, D318, F421).
 * Idempotent; safe to call again on remount. Call before any plugin bundle loads.
 */
export function registerWebHostServices(): void {
    setWebHostServices({
        users: {
            searchManaged: (params) => ManagedUsersApi.list(params),
        },
        realtime: gatedRealtimeHost,
        pagePrompt: () => {
            if (typeof window === 'undefined') {
                return null;
            }
            return pagePromptFromSearch(window.location.search);
        },
    });
}
