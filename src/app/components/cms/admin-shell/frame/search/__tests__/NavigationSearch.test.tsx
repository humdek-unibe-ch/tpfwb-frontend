/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../../test-utils/renderWithProviders';
import { NavigationSearch } from '../NavigationSearch';
import { ADMIN_SCREENS } from '../../../../../../../config/admin-screens';

const push = vi.fn();
const denied = vi.hoisted(() => new Set<string>());

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push }),
    usePathname: () => '/admin',
}));

// The search index is permission-gated; grant the reads this spec relies on so
// "Assets" is a stable, predictable row to assert against.
vi.mock('../../../../../../../hooks/useAuth', () => ({
    useAuth: () => ({
        hasPermission: (permission: string) => !denied.has(permission),
        permissionChecker: {
            canManageUsers: () => false,
            canReadUsers: () => false,
            canReadGroups: () => false,
            canReadRoles: () => false,
            canManageAssets: () => true,
            canReadAssets: () => true,
            canViewUnusedSections: () => false,
            canManageActions: () => false,
            canManageScheduledJobs: () => false,
            canReadActions: () => false,
            canReadScheduledJobs: () => false,
            canReadLanguages: () => false,
            canAccessDataBrowser: () => false,
            canViewAuditLogs: () => false,
            canReadCache: () => false,
            canManagePlugins: () => false,
        },
    }),
}));

vi.mock('../../../../../frontend/plugin-runtime', () => ({
    usePluginMenuItems: () => [],
}));

type TSearchProps = Parameters<typeof NavigationSearch>[0];

function renderSearch(adminPagesData: TSearchProps['adminPagesData'] = {}, props: Partial<TSearchProps> = {}) {
    return renderWithProviders(
        <div>
            <button type="button">outside</button>
            <NavigationSearch adminPagesData={adminPagesData} deletedPages={[]} focusToken={0} {...props} />
        </div>,
    );
}

const getInput = () => screen.getByPlaceholderText('Search');

describe('NavigationSearch results panel', () => {
    beforeEach(() => {
        push.mockClear();
        denied.clear();
    });

    it('says on pointing what it searches and its key, and nothing while there is text', async () => {
        renderSearch();

        await userEvent.hover(getInput());
        expect(await screen.findByRole('tooltip')).toHaveTextContent(/^Search all screens and pages \(Ctrl\+K\)$/);

        await userEvent.type(getInput(), 'calendar');
        await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument());
    });

    it('offers Jobs Calendar to a caller with admin.scheduled_job.read', async () => {
        renderSearch();

        await userEvent.type(getInput(), 'calendar');

        expect(screen.getByRole('link', { name: /Calendar/ })).toHaveAttribute(
            'href',
            '/admin/scheduled-jobs/calendar',
        );
    });

    it('does not offer Jobs Calendar without admin.scheduled_job.read', async () => {
        denied.add('admin.scheduled_job.read');
        renderSearch();

        await userEvent.type(getInput(), 'calendar');

        expect(screen.queryByRole('link', { name: /Calendar/ })).toBeNull();
    });

    it('opens the results panel once a query is typed', async () => {
        renderSearch();

        await userEvent.type(getInput(), 'a');

        expect(screen.getByRole('navigation', { name: 'Search results' })).toBeInTheDocument();
        // Results are real links, and the count is announced.
        expect(screen.getByRole('link', { name: /Assets/ })).toHaveAttribute('href', '/admin/assets');
        expect(screen.getByRole('status')).toHaveTextContent(/\d+ results?/);
    });

    it('shows Ctrl K in the empty field and a clear button once something is typed', async () => {
        renderSearch();
        expect(screen.getByText('Ctrl K')).toBeInTheDocument();
        await userEvent.type(getInput(), 'a');
        expect(screen.queryByText('Ctrl K')).toBeNull();
        expect(screen.getByRole('button', { name: 'Clear search' })).toBeInTheDocument();
    });

    it('opens the first result with Enter and walks the results with the arrow keys', async () => {
        renderSearch();
        await userEvent.type(getInput(), 'assets{ArrowDown}');
        expect(screen.getByRole('link', { name: /Assets/ })).toHaveFocus();
        await userEvent.keyboard('{ArrowUp}');
        expect(getInput()).toHaveFocus();
        await userEvent.keyboard('{Enter}');
        expect(push).toHaveBeenCalledWith('/admin/assets');
        expect(getInput()).toHaveValue('');
    });

    it('puts the cursor in the field on every new focus token', () => {
        renderSearch({}, { focusToken: 1 });
        expect(getInput()).toHaveFocus();
    });

    it('marks a deleted page', async () => {
        const page = {
            url: '/diary', id_parent_page: null, is_headless: false, is_open_access: true, id_page_access_types: 1,
            id_page_types: 1, is_system: false, is_settings: false, crud: 15, menu_eligible: true,
        };
        renderSearch(
            { allPages: [{ keyword: 'diary-new', title: 'diary-new', is_system: false }] },
            { deletedPages: [{ ...page, id_pages: 20, keyword: 'diary-old', deleted_at: '2026-01-01T00:00:00Z' }] },
        );
        await userEvent.type(getInput(), 'diary');
        const [live, deleted] = screen.getAllByRole('link');
        expect(live).toHaveTextContent('diary-new');
        expect(live).not.toHaveTextContent('Deleted');
        expect(deleted).toHaveAttribute('href', '/admin/pages/diary-old');
        expect(deleted).toHaveTextContent('Deleted page');
        expect(deleted).toHaveTextContent(/Deleted$/);
    });

    it('closes the panel when clicking outside, keeping the typed query', async () => {
        renderSearch();

        await userEvent.type(getInput(), 'a');
        expect(screen.getByRole('navigation', { name: 'Search results' })).toBeInTheDocument();

        await userEvent.click(screen.getByRole('button', { name: 'outside' }));

        expect(screen.queryByRole('navigation', { name: 'Search results' })).toBeNull();
        expect(getInput()).toHaveValue('a');
    });

    it('closes the panel on Escape without clearing the query', async () => {
        renderSearch();

        await userEvent.type(getInput(), 'a');
        await userEvent.keyboard('{Escape}');

        expect(screen.queryByRole('navigation', { name: 'Search results' })).toBeNull();
        expect(getInput()).toHaveValue('a');
    });

    it('reopens the panel when the input is clicked again after dismissal', async () => {
        renderSearch();

        await userEvent.type(getInput(), 'a');
        await userEvent.keyboard('{Escape}');
        expect(screen.queryByRole('navigation', { name: 'Search results' })).toBeNull();

        await userEvent.click(getInput());

        expect(screen.getByRole('navigation', { name: 'Search results' })).toBeInTheDocument();
    });

    it('closes the panel and clears the query after selecting a result', async () => {
        renderSearch();

        await userEvent.type(getInput(), 'a');
        await userEvent.click(screen.getByRole('link', { name: /Assets/ }));

        expect(push).toHaveBeenCalledWith('/admin/assets');
        expect(screen.queryByRole('navigation', { name: 'Search results' })).toBeNull();
        expect(getInput()).toHaveValue('');
    });

    // Workspace rule 12.3: every menu screen is searchable. A screen added to
    // the registry is found by its label without touching this test.
    it.each(ADMIN_SCREENS.filter((s) => s.in_menu).map((s) => [s.label, s.path] as const))(
        'finds the menu screen "%s" by its label',
        async (label, path) => {
            renderSearch();

            await userEvent.type(getInput(), label.toLowerCase());

            const hrefs = screen.getAllByRole('link').map((link) => link.getAttribute('href'));
            expect(hrefs).toContain(path);
        },
    );

    it('finds Translations when typing "tra"', async () => {
        renderSearch();

        await userEvent.type(getInput(), 'tra');

        expect(screen.getByRole('link', { name: /Translations/ })).toHaveAttribute('href', '/admin/translations');
    });

    // Configuration pages are not menu screens: they arrive via
    // configurationPageLinks (useAdminPages). A new settings page such as
    // tpfwb-mobile-config is searchable the same way as tpfwb-mail-config (rule 12.3).
    it('finds tpfwb-mobile-config from configurationPageLinks like tpfwb-mail-config', async () => {
        renderSearch({
            configurationPageLinks: [
                { keyword: 'tpfwb-mail-config', label: 'tpfwb-mail-config' },
                { keyword: 'tpfwb-mobile-config', label: 'tpfwb-mobile-config' },
            ],
        });

        await userEvent.type(getInput(), 'tpfwb-mobile-config');

        expect(screen.getByRole('link', { name: /tpfwb-mobile-config/ })).toHaveAttribute(
            'href',
            '/admin/pages/tpfwb-mobile-config',
        );

        await userEvent.clear(getInput());
        await userEvent.type(getInput(), 'tpfwb-mail-config');

        expect(screen.getByRole('link', { name: /tpfwb-mail-config/ })).toHaveAttribute(
            'href',
            '/admin/pages/tpfwb-mail-config',
        );
    });

    it('closes the panel when the clear button is pressed', async () => {
        renderSearch();

        await userEvent.type(getInput(), 'a');
        await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));

        expect(screen.queryByRole('navigation', { name: 'Search results' })).toBeNull();
        expect(getInput()).toHaveValue('');
    });
});
