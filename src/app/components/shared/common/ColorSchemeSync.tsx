/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useEffect, useEffectEvent } from 'react';
import { useMantineColorScheme, type MantineColorScheme } from '@mantine/core';
import { COLOR_SCHEME_COOKIE } from '../../../../config/cookie-names';
import { useDisplaySettings } from '../../../../hooks/useDisplaySettings';
import { readCookieValue } from '../../../../utils/auth.utils';
import { isActingAsAnother } from '../../../store/impersonation.store';

/**
 * Applies the light or dark choice of the signed-in person's account to this browser, so it is right after a
 * sign-in without a reload and after a change on another computer. A person who never chose keeps what the
 * browser has.
 *
 * It runs when the account's choice changes, not when Mantine's value does: the live preview may still change
 * the mode for itself. The cookie follows too, because the server draws from it while an administrator acts as
 * another person.
 */
export function ColorSchemeSync(): null {
    const { colorScheme, setColorScheme } = useMantineColorScheme();
    const { display, canSave } = useDisplaySettings();
    const accountScheme = display?.color_scheme ?? null;

    const apply = useEffectEvent((scheme: MantineColorScheme) => {
        if (isActingAsAnother()) return;
        if (scheme !== colorScheme || scheme !== readCookieValue(COLOR_SCHEME_COOKIE)) setColorScheme(scheme);
    });

    useEffect(() => {
        if (canSave && accountScheme !== null) apply(accountScheme);
    }, [canSave, accountScheme]);

    return null;
}
