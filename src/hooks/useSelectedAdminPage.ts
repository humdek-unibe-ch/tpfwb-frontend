/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
/**
 * Narrow subscription hook for a single admin page by keyword.
 *
 * Looks in the live pages first, then in the marked-deleted ones, so a deleted page still opens
 * its panel with Restore (only for holders of the delete right, see `useDeletedAdminPages`).
 *
 * Delegates to the authoritative `useAdminPages()` hook so there is exactly
 * one `useQuery` instance bound to the `['admin-pages']` key and one
 * `enabled` gate across the entire admin session. Consumers that only need
 * the matching `IAdminPage` get it via a cheap `useMemo` lookup over the
 * already-transformed `allPages` array — unrelated admin-pages re-renders
 * only fire if the selected page's record itself changed.
 *
 * Use this in inspectors/editors that only need one page identity; use
 * `useAdminPages` for list/tree views that need the full transformed
 * dataset.
 *
 * @module hooks/useSelectedAdminPage
 */

import { useMemo } from 'react';
import type { IAdminPage } from '../types/responses/admin/admin.types';
import { useAdminPages } from './useAdminPages';
import { useDeletedAdminPages } from './useDeletedAdminPages';

export function useSelectedAdminPage(keyword: string | null | undefined) {
    const { pages, isLoading: isLoadingLive, isFetching, error } = useAdminPages();
    const { deletedPages, isLoading: isLoadingDeleted } = useDeletedAdminPages();

    const page = useMemo<IAdminPage | null>(() => {
        if (!keyword) return null;
        const hasKeyword = (p: IAdminPage) => p.keyword === keyword;
        return pages.find(hasKeyword) ?? deletedPages.find(hasKeyword) ?? null;
    }, [pages, deletedPages, keyword]);

    return {
        page,
        isLoading: isLoadingLive || (page === null && isLoadingDeleted),
        isFetching,
        error,
    };
}
