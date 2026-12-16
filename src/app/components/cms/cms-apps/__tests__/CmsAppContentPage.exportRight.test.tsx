/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { CmsAppContentPage } from '../CmsAppContentPage';

const state = vi.hoisted(() => ({ held: new Set<string>() }));

vi.mock('../../../../../hooks/useAuth', () => ({
    useAuth: () => ({
        permissionChecker: {
            hasPermission: (name: string) => state.held.has(name),
            canReadPages: () => state.held.has('admin.page.read'),
        },
    }),
}));

vi.mock('../../../../../hooks/useCmsApps', () => ({
    useCmsAppBySlugQuery: () => ({
        data: { slug: 'news', name: 'News', pages: [{ page_id: 1, keyword: 'cms-news', cms_app_role: 'cms_list' }] },
        isLoading: false,
        error: null,
    }),
}));

// The host draws the button from `canExport`; its list and contexts are not what is tested here.
vi.mock('../CmsAppContentHost', () => ({
    CmsAppContentHost: ({ canExport }: { canExport?: boolean }) => (canExport ? <button>Export app</button> : <p>host</p>),
}));

describe('CmsAppContentPage: the right to export the app (B27)', () => {
    beforeEach(() => state.held.clear());

    it('offers no Export app to an editor who may read pages but not export them', () => {
        state.held.add('admin.page.read');
        renderWithProviders(<CmsAppContentPage slug="news" />);
        expect(screen.getByText('host')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Export app' })).not.toBeInTheDocument();
    });

    it('offers Export app to a holder of admin.page.export', () => {
        state.held.add('admin.page.read').add('admin.page.export');
        renderWithProviders(<CmsAppContentPage slug="news" />);
        expect(screen.getByRole('button', { name: 'Export app' })).toBeInTheDocument();
    });
});
