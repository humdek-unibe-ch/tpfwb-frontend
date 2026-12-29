/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import '@fontsource-variable/inter';
import { useMemo, type ReactNode } from 'react';
import { MantineThemeProvider } from '@mantine/core';
import { useAdminLook } from '../look/AdminLookProvider';
import { adminTheme, adminThemeCss } from './adminTheme';

/**
 * Gives the admin its theme in the person's accent. The style element is also the marker (`data-admin-root`) its
 * variables depend on: they hold for the whole document while the admin is open, dialogs and lists in `<body>`
 * included, are in the first HTML, and end when the admin is left. Not a second `MantineProvider`: that would
 * keep a light/dark state of its own.
 */
export function AdminThemeProvider({ children }: { children: ReactNode }) {
    const { look } = useAdminLook();
    const theme = useMemo(() => adminTheme(look.accent), [look.accent]);
    const css = useMemo(() => adminThemeCss(look.accent), [look.accent]);
    return (
        <MantineThemeProvider theme={theme}>
            <style data-admin-root dangerouslySetInnerHTML={{ __html: css }} />
            {children}
        </MantineThemeProvider>
    );
}
