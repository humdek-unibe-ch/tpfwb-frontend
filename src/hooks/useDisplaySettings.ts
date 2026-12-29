/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import type { IDisplaySettings, IDisplaySettingsPatch } from '@tpfwb/shared';
import { AuthApi } from '../api/auth.api';
import { isActingAsAnother, useImpersonationStore } from '../app/store/impersonation.store';
import { REACT_QUERY_CONFIG } from '../config/react-query.config';
import type { IUserDataResponse } from '../types/auth/jwt-payload.types';
import { useAuthUser } from './useUserData';

const { USER_DATA } = REACT_QUERY_CONFIG.QUERY_KEYS;
const MUTATION_KEY = ['display-settings'];

function withPatch(envelope: IUserDataResponse, patch: IDisplaySettingsPatch): IUserDataResponse {
    const { display } = envelope.data;
    return {
        ...envelope,
        data: {
            ...envelope.data,
            display: { ...display, ...patch, admin: { ...display.admin, ...patch.admin } },
        },
    };
}

/**
 * How the screens look for the signed-in person, kept in their account (D399, D401).
 *
 * `save` shows the change at once in the cached user data and sends only what changed. A guest, or an
 * administrator acting as another person, saves nothing (`canSave` is false).
 */
export function useDisplaySettings(): {
    display: IDisplaySettings | null;
    canSave: boolean;
    save: (patch: IDisplaySettingsPatch) => void;
} {
    const queryClient = useQueryClient();
    const { user } = useAuthUser();
    const isImpersonating = useImpersonationStore((state) => state.isImpersonating);
    const canSave = user !== null && !isImpersonating;

    const { mutate } = useMutation({
        ...REACT_QUERY_CONFIG.DEFAULT_OPTIONS.mutations,
        mutationKey: MUTATION_KEY,
        // Two quick changes are sent one after the other, so the server merges the second into the first.
        scope: { id: 'display-settings' },
        mutationFn: (patch: IDisplaySettingsPatch) => AuthApi.updateDisplaySettings(patch),
        onMutate: async (patch) => {
            await queryClient.cancelQueries({ queryKey: USER_DATA });
            const previous = queryClient.getQueryData<IUserDataResponse>(USER_DATA);
            if (previous?.data) {
                queryClient.setQueryData<IUserDataResponse>(USER_DATA, withPatch(previous, patch));
            }
            return { previous };
        },
        onError: (_error, _patch, context) => {
            if (context?.previous) {
                queryClient.setQueryData(USER_DATA, context.previous);
            }
            notifications.show({ color: 'red', message: 'Your display settings could not be saved.' });
        },
        onSuccess: (envelope) => {
            // While a later change waits, this answer does not have it yet: writing it would undo that change
            // on screen for a moment. The last answer holds them all.
            if (queryClient.isMutating({ mutationKey: MUTATION_KEY }) > 1) return;
            queryClient.setQueryData(USER_DATA, envelope);
        },
    });

    const save = useCallback(
        (patch: IDisplaySettingsPatch) => {
            if (canSave && !isActingAsAnother()) mutate(patch);
        },
        [canSave, mutate],
    );

    return { display: user?.display ?? null, canSave, save };
}
