/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import { useCallback } from 'react';
import { useMantineColorScheme, type MantineColorScheme } from '@mantine/core';
import { useDisplaySettings } from './useDisplaySettings';

/**
 * Light, dark or auto: one choice for the admin and the website (D401). `choose` changes it at once in this
 * browser and saves it in the account of a signed-in person; for a guest only the cookie remembers it.
 */
export function useColorSchemeChoice(): {
    colorScheme: MantineColorScheme;
    choose: (scheme: MantineColorScheme) => void;
} {
    const { colorScheme, setColorScheme } = useMantineColorScheme();
    const { save } = useDisplaySettings();

    const choose = useCallback(
        (scheme: MantineColorScheme) => {
            setColorScheme(scheme);
            save({ color_scheme: scheme });
        },
        [setColorScheme, save],
    );

    return { colorScheme, choose };
}
