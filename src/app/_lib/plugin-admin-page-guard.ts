/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Server-side guard for a plugin admin page (rule 4.13).
 *
 * A plugin admin page declares one permission in its manifest; the backend
 * refuses a manifest whose page permission the plugin does not declare. The
 * page opens only for users who hold it, checked here before any client
 * component mounts, so a typed URL gets the same answer as the menu.
 *
 * - Page found: `admin.access` plus the page's permission, else no-access.
 * - Manifest read but no such plugin / slug: only the `admin.access`
 *   baseline; the host route shows its "page not available" state.
 * - Manifest unreachable (`null`): if the session was read (the backend
 *   answered user-data), we cannot know the page's permission, so no page.
 *   During a backend outage (`requireAdminAccessSSR` returns `[]`) the page
 *   keeps the decided fail-open of the other admin guards.
 */
import { redirect } from 'next/navigation';
import { ROUTES } from '../../config/routes.config';
import { requireAdminAccessSSR, requireAdminPermission } from './admin-guard';
import { getPluginManifestSSR } from './server-fetch';

interface IManifestAdminPage {
    slug?: unknown;
    permission?: unknown;
}

interface IManifestPlugin {
    pluginId?: unknown;
    adminPages?: unknown;
}

/** The permission a plugin's admin page declares, or `null` when the manifest has no such page. */
export function findPluginAdminPagePermission(
    manifest: unknown,
    pluginId: string,
    slug: string,
): string | null {
    const envelope = manifest as { data?: { plugins?: unknown } } | null;
    const plugins = envelope?.data?.plugins;
    if (!Array.isArray(plugins)) return null;

    for (const plugin of plugins as IManifestPlugin[]) {
        if (plugin?.pluginId !== pluginId || !Array.isArray(plugin.adminPages)) continue;
        for (const page of plugin.adminPages as IManifestAdminPage[]) {
            if (page?.slug === slug && typeof page.permission === 'string' && page.permission !== '') {
                return page.permission;
            }
        }
    }
    return null;
}

/** Require admin access plus the permission the plugin declares for this admin page. */
export async function requirePluginAdminPageAccess(pluginId: string, slug: string): Promise<void> {
    const manifest = await getPluginManifestSSR();
    if (manifest === null) {
        // The manifest could not be read. Backend down: the decided fail-open of every admin guard
        // (`requireAdminAccessSSR` returns [] then). Session read: we cannot know the page's permission, so no page.
        const permissions = await requireAdminAccessSSR();
        if (permissions.length > 0) redirect(ROUTES.NO_ACCESS);
        return;
    }
    const permission = findPluginAdminPagePermission(manifest, pluginId, slug);
    await requireAdminPermission(permission ?? undefined);
}
