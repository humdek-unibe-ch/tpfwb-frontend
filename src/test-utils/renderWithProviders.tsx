/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * `renderWithProviders` — render a component inside the providers the app
 * relies on (Mantine theme + React Query + preview mode). Use this instead of RTL's bare
 * `render` so component/hook tests behave like the real app.
 *
 * The QueryClient disables retries and caching so tests are deterministic and
 * order-independent (canonical Testing Rule 14).
 */
import type { ReactElement, ReactNode } from 'react';
import { render, type RenderOptions } from '@testing-library/react';
import { MantineProvider, type MantineThemeOverride } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PreviewModeProvider } from '../app/components/contexts/PreviewModeContext';

/** jsdom has no layout, so Mantine would hide a detached dropdown. */
const TEST_THEME: MantineThemeOverride = {
    components: {
        Popover: { defaultProps: { hideDetached: false } },
        Menu: { defaultProps: { hideDetached: false, transitionProps: { duration: 0 } } },
        Tooltip: { defaultProps: { hideDetached: false } },
    },
};

function mergeTheme(theme?: MantineThemeOverride): MantineThemeOverride {
    if (!theme) {
        return TEST_THEME;
    }
    const components = { ...TEST_THEME.components } as Record<string, { defaultProps?: Record<string, unknown> }>;
    for (const [name, value] of Object.entries(theme.components ?? {})) {
        const base = components[name];
        components[name] = {
            ...base,
            ...value,
            defaultProps: {
                ...base?.defaultProps,
                ...(value as { defaultProps?: Record<string, unknown> }).defaultProps,
            },
        };
    }
    return {
        ...TEST_THEME,
        ...theme,
        components,
    };
}

export function createTestQueryClient(): QueryClient {
    return new QueryClient({
        defaultOptions: {
            queries: { retry: false, gcTime: 0, staleTime: 0 },
            mutations: { retry: false },
        },
    });
}

interface IProvidersProps {
    children: ReactNode;
    queryClient: QueryClient;
    previewMode: boolean;
    colorScheme?: 'light' | 'dark';
    theme?: MantineThemeOverride;
}

function AllProviders({ children, queryClient, previewMode, colorScheme, theme }: IProvidersProps): ReactElement {
    return (
        <MantineProvider theme={mergeTheme(theme)} forceColorScheme={colorScheme}>
            <QueryClientProvider client={queryClient}>
                <PreviewModeProvider initialPreviewMode={previewMode}>{children}</PreviewModeProvider>
            </QueryClientProvider>
        </MantineProvider>
    );
}

export interface IRenderWithProvidersOptions extends Omit<RenderOptions, 'wrapper'> {
    queryClient?: QueryClient;
    /** The person looks at the draft of the page (an editor in preview mode). Default: the published version. */
    previewMode?: boolean;
    /** Forces the light or dark mode the page is shown in. Default: not forced, so a theme switch can change it. */
    colorScheme?: 'light' | 'dark';
    /** Mantine theme for this render, e.g. transitions off so a menu opens without timers. Default: Mantine's default theme. */
    theme?: MantineThemeOverride;
}

export function renderWithProviders(ui: ReactElement, options: IRenderWithProvidersOptions = {}) {
    const { queryClient = createTestQueryClient(), previewMode = false, colorScheme, theme, ...rest } = options;
    const result = render(ui, {
        wrapper: ({ children }) => (
            <AllProviders queryClient={queryClient} previewMode={previewMode} colorScheme={colorScheme} theme={theme}>
                {children}
            </AllProviders>
        ),
        ...rest,
    });
    return { queryClient, ...result };
}
