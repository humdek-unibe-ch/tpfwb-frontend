/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * The pages that are marked deleted, for the menu's group "Deleted pages" and the admin search (D398).
 *
 * The server answers `403` to a `deleted` filter from anyone without the delete right, so without it (or without
 * the read right of the Pages screen) no request is sent.
 *
 * @module hooks/useDeletedAdminPages
 */
import { useQuery } from '@tanstack/react-query';
import { AdminApi } from '../api/admin';
import { canOpenAdminScreen, getAdminScreen } from '../config/admin-screens';
import { REACT_QUERY_CONFIG, refetchOnMountWhenInvalidated } from '../config/react-query.config';
import { PERMISSIONS } from '../types/auth/jwt-payload.types';
import type { IAdminPagesListParams } from '../types/requests/admin/admin-pages-list.types';
import type { IAdminPage } from '../types/responses/admin/admin.types';
import { ADMIN_PAGES_QUERY_KEYS } from './useAdminPages';
import { useAuth } from './useAuth';

const DELETED_ONLY: IAdminPagesListParams = { deleted: 'only' };
const NO_PAGES: IAdminPage[] = [];

export function useDeletedAdminPages(): { deletedPages: IAdminPage[]; isLoading: boolean } {
    const { isAuthenticated, hasPermission } = useAuth();
    const isAllowed =
        isAuthenticated &&
        hasPermission(PERMISSIONS.ADMIN_PAGE_DELETE) &&
        canOpenAdminScreen(getAdminScreen('pages'), hasPermission);

    const { data, isLoading } = useQuery({
        queryKey: ADMIN_PAGES_QUERY_KEYS.list(DELETED_ONLY),
        queryFn: async () => AdminApi.getAdminPages(DELETED_ONLY),
        enabled: isAllowed,
        staleTime: REACT_QUERY_CONFIG.CACHE_TIERS.ADMIN_PAGES.staleTime,
        gcTime: REACT_QUERY_CONFIG.CACHE_TIERS.ADMIN_PAGES.gcTime,
        retry: REACT_QUERY_CONFIG.DEFAULT_OPTIONS.queries.retry,
        refetchOnMount: refetchOnMountWhenInvalidated,
        refetchOnWindowFocus: false,
        refetchOnReconnect: true,
    });

    // A cached answer of someone who had the right is not shown to someone without it.
    return { deletedPages: isAllowed && Array.isArray(data) ? data : NO_PAGES, isLoading };
}
