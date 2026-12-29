/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
'use client';

import type { CSSProperties, ReactNode } from 'react';
import {
    convertCssVariables,
    DEFAULT_THEME,
    defaultCssVariablesResolver,
    MantineThemeProvider,
    mergeMantineTheme,
    useComputedColorScheme,
} from '@mantine/core';
import { theme } from '../../../../../theme';

/**
 * Without weight of their own (`:where`), so the contrast fixes of `globals.css` win here as they do on the
 * website. A value set on this element wins over the admin's, which it would otherwise inherit from `<html>`.
 */
const PUBLIC_THEME_CSS = convertCssVariables(
    defaultCssVariablesResolver(mergeMantineTheme(DEFAULT_THEME, theme)),
    '[data-public-theme]',
).replace(/\[data-public-theme\](\[data-mantine-color-scheme="\w+"\])?\{/g, ':where([data-public-theme]$1){');

const SCOPE_STYLE: CSSProperties = {
    height: '100%',
    color: 'var(--mantine-color-text)',
    backgroundColor: 'var(--mantine-color-body)',
    fontFamily: 'var(--mantine-font-family)',
};

/**
 * A participant page drawn inside the admin keeps the website's look: the root theme and its variables hold again
 * inside this element. Known limit: a list or dialog that opens inside the preview is drawn in `<body>`, outside
 * this element, and has the admin's colours.
 */
export function PublicThemeScope({ children }: { children: ReactNode }) {
    const scheme = useComputedColorScheme('light');
    return (
        <MantineThemeProvider theme={theme} inherit={false}>
            <style dangerouslySetInnerHTML={{ __html: PUBLIC_THEME_CSS }} />
            <div data-public-theme data-mantine-color-scheme={scheme} style={SCOPE_STYLE}>
                {children}
            </div>
        </MantineThemeProvider>
    );
}
