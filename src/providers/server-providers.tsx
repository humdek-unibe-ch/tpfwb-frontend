/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Server-side provider shell (Server Component).
 *
 * Resolves SSR-scoped state (language, preview flag, color scheme,
 * authenticated user) once per request, seeds them into a `QueryClient`,
 * and passes the dehydrated cache + the cookie-derived flags to
 * `ClientProviders` (the client boundary).
 *
 * Splitting server vs. client providers into two files keeps the root
 * `app/layout.tsx` focused on `<html>`/`<head>` concerns and makes the
 * runtime split obvious.
 */

import { dehydrate } from '@tanstack/react-query';
import { cookies } from 'next/headers';
import { ClientProviders } from './providers';
import { REACT_QUERY_CONFIG } from '../config/react-query.config';
import { getQueryClient } from './query-client';
import {
    getAuthMeSSR,
    getPublicLanguagesSSR,
    getSystemTextsSSR,
    resolveColorSchemeSSR,
    resolveLanguageSSR,
    resolvePreviewSSR,
} from '../app/_lib/server-fetch';
import { AUTH_COOKIE } from '../config/cookie-names';

export async function ServerProviders({ children }: { children: React.ReactNode }) {
    const jar = await cookies();
    const hasAuthCookie = Boolean(jar.get(AUTH_COOKIE)?.value);

    // Resolve every SSR-scoped concern in parallel:
    //   - language (cookie or accept-language hint)
    //   - user envelope (only when tpfwb_auth is present — anonymous visitors
    //     would otherwise pay for a guaranteed 401 on every page)
    //   - preview flag (admin draft view)
    //   - color scheme (light / dark / auto)
    const [
        { id: initialLanguageId, languages },
        userData,
        initialPreviewMode,
        initialColorScheme,
    ] = await Promise.all([
        resolveLanguageSSR(),
        hasAuthCookie ? getAuthMeSSR() : Promise.resolve(null),
        resolvePreviewSSR(),
        resolveColorSchemeSSR(),
    ]);

    const queryClient = getQueryClient();

    // The built-in visitor labels in this language, here and not in a page's layout: components above the page
    // (`PluginsProvider`) read them too, and an entry somebody above already reads takes the server's data only
    // after the first picture, which then shows the English defaults. A failed fetch is not seeded, so the client asks.
    const systemTexts = initialLanguageId > 0 ? await getSystemTextsSSR(initialLanguageId) : null;
    if (systemTexts) {
        queryClient.setQueryData(REACT_QUERY_CONFIG.QUERY_KEYS.SYSTEM_TEXTS(initialLanguageId), systemTexts);
    }

    if (Array.isArray(languages) && languages.length > 0) {
        queryClient.setQueryData(REACT_QUERY_CONFIG.QUERY_KEYS.PUBLIC_LANGUAGES, languages);
    } else {
        await queryClient
            .prefetchQuery({
                queryKey: REACT_QUERY_CONFIG.QUERY_KEYS.PUBLIC_LANGUAGES,
                queryFn: async () => (await getPublicLanguagesSSR()) ?? [],
            })
            .catch(() => undefined);
    }

    // Seed `['user-data']` only when the server can confirm the auth state.
    // When `hasAuthCookie` is true and the backend returned a user envelope,
    // seed it so `useAuthStatus` resolves on first paint. We deliberately
    // skip the negative seed when the upstream call FAILED for an
    // authenticated visitor (`userData === null && hasAuthCookie`) so a
    // transient backend outage doesn't render as a logout.
    //
    // We do NOT seed an anonymous sentinel when there is no auth cookie.
    // Seeding `{ data: null }` would have `HydrationBoundary` overwrite the
    // post-login user-data cache entry on client-side navigations to the home
    // page (the SSR sentinel is timestamped after the login fetch, so React
    // Query's "newer wins" logic picks the server copy and flashes Login).
    if (userData) {
        queryClient.setQueryData(REACT_QUERY_CONFIG.QUERY_KEYS.USER_DATA, userData);
    }

    return (
        <ClientProviders
            dehydratedState={dehydrate(queryClient)}
            initialLanguageId={initialLanguageId}
            initialLanguages={languages}
            initialPreviewMode={initialPreviewMode}
            initialColorScheme={initialColorScheme}
            isGuestVisit={!hasAuthCookie}
        >
            {children}
        </ClientProviders>
    );
}
