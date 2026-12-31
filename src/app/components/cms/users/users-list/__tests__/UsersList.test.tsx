/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { DEVICE_COOKIES } from '../../../../../../config/cookie-names';
import { resetDeviceStores } from '../../../../../store/deviceStore';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { UsersList } from '../UsersList';
import type { IUserBasic, IUsersListResponse } from '../../../../../../types/responses/admin/users.types';

const listMock = vi.fn();

vi.mock('../../../../../../api/admin/revision-history.api', () => ({
    AdminRevisionHistoryApi: { list: (...args: unknown[]) => listMock(...args) },
}));

const useUsersMock = vi.fn();
const exportMock = vi.fn();

vi.mock('../../../../../../hooks/useUsers', () => ({
    useUsers: (...args: unknown[]) => useUsersMock(...args),
    useUsersStats: () => ({ data: undefined, isLoading: false, isError: false }),
    useBulkAddUsersToGroup: () => ({ mutate: vi.fn(), isPending: false }),
    useBulkRemoveUsersFromGroup: () => ({ mutate: vi.fn(), isPending: false }),
    useBulkSendActivation: () => ({ mutate: vi.fn(), isPending: false }),
    useBulkDeleteUsers: () => ({ mutate: vi.fn(), isPending: false }),
    useExportUsersCsv: () => ({ mutate: exportMock, isPending: false }),
    useUser: () => ({ data: undefined, isPending: false, isError: false }),
}));

vi.mock('../../../../../../hooks/useUserData', () => ({
    useAuthUser: () => ({ user: { id: 'pub-me' }, permissionChecker: null, isLoading: false, error: null }),
}));

vi.mock('../../../../../../hooks/useLanguages', () => ({
    usePublicLanguages: () => ({ languages: [], defaultLanguage: undefined, isLoading: false }),
}));

vi.mock('../../../../../../hooks/useGroups', () => ({
    useAllGroups: () => ({ data: { groups: [] }, isLoading: false }),
}));

vi.mock('../../../../../../hooks/useRoles', () => ({
    useAllRoles: () => ({ data: { roles: [] }, isLoading: false }),
}));

function baseUser(over: Partial<IUserBasic> = {}): IUserBasic {
    return {
        id: 42,
        email: 'tester@tpfwb.test',
        name: 'Test User',
        user_name: 'tester',
        last_login: null,
        status: 'active',
        blocked: false,
        is_system: false,
        receives_notifications: true,
        receives_emails: true,
        code: null,
        validation_code: null,
        groups: '',
        roles: '',
        user_activity: 0,
        user_type_code: 'user',
        user_type: 'User',
        ...over,
    };
}

const page = (users: IUserBasic[]): IUsersListResponse => ({
    users,
    pagination: {
        page: 1,
        pageSize: 20,
        totalCount: users.length,
        totalPages: 1,
        hasNext: false,
        hasPrevious: false,
    },
    hidden_test_users: 0,
});

function setup(users: IUserBasic[]) {
    useUsersMock.mockReturnValue({ data: page(users), isFetching: false, error: null, refetch: vi.fn() });
    draw({ canCreate: true, canUpdate: true, canDelete: true, canBlock: true, canImpersonate: true });
}

function draw(permissions: Parameters<typeof UsersList>[0]['permissions'], searchParams = '') {
    renderWithProviders(
        <NuqsTestingAdapter hasMemory searchParams={searchParams}>
            <UsersList permissions={permissions} />
        </NuqsTestingAdapter>,
    );
}

/** The params of the last read of the list. */
const lastRead = () => useUsersMock.mock.calls.at(-1)?.[0] as Record<string, unknown>;

describe('UsersList (test participants and entry points)', () => {
    beforeEach(() => {
        sessionStorage.clear();
        resetDeviceStores();
        exportMock.mockReset();
        listMock.mockReset();
        listMock.mockResolvedValue({
            current_version: 1,
            total: 0,
            page: 1,
            page_size: 20,
            items: [],
        });
    });

    it('shows the Test badge and clock text for a test participant', async () => {
        setup([
            baseUser({
                is_test: true,
                test_clock_offset_seconds: 86_400 + 10_800,
            }),
        ]);
        expect(await screen.findByText('Test')).toBeInTheDocument();
        expect(screen.getByText(/Clock \+1 day 3 hours/)).toBeInTheDocument();
    });

    it('shows neither badge nor clock for a normal user', async () => {
        setup([baseUser()]);
        await screen.findByText('tester@tpfwb.test');
        expect(screen.queryByText('Test')).not.toBeInTheDocument();
        expect(screen.queryByText(/Clock \+/)).not.toBeInTheDocument();
    });

    it('links the Timeline action to the user timeline route', async () => {
        setup([baseUser({ id: 99 })]);
        const link = await screen.findByRole('link', { name: 'Timeline of Test User' });
        expect(link).toHaveAttribute('href', '/admin/users/99/timeline');
    });

    it('sorts by Registered and sends sort=created_at', async () => {
        const user = userEvent.setup();
        setup([
            baseUser({
                created_at: '2026-12-01T10:00:00Z',
                activated_at: '2026-12-02T10:00:00Z',
                last_login: '2026-12-03T10:00:00Z',
            }),
        ]);
        await screen.findByText('tester@tpfwb.test');
        expect(screen.getByRole('columnheader', { name: 'Last login' })).toBeInTheDocument();
        // Hidden at first (D408): switched on in Columns.
        expect(screen.queryByRole('columnheader', { name: 'Registered' })).not.toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'Columns (8 hidden)' }));
        await user.click(await screen.findByRole('checkbox', { name: 'Registered' }));
        expect(screen.getByRole('columnheader', { name: 'Registered' })).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'Sort by Registered' }));
        await waitFor(() => {
            expect(lastRead().sort).toBe('created_at');
        });
    });

    it('opens membership history for the user', async () => {
        const user = userEvent.setup();
        setup([baseUser({ id: 7, name: 'Ada Lovelace' })]);
        expect((await screen.findAllByText('Ada Lovelace')).length).toBeGreaterThan(0);
        await user.click(screen.getByRole('button', { name: 'More actions for Ada Lovelace' }));
        await user.click(await screen.findByRole('menuitem', { name: 'Membership history' }));
        await waitFor(() => expect(listMock).toHaveBeenCalledWith('membership', 7, 1, 20));
        expect(screen.getByText(/History · groups and roles of Ada Lovelace/)).toBeInTheDocument();
    });

    it('testAReaderSeesNoWriteControl', async () => {
        const user = userEvent.setup();
        useUsersMock.mockReturnValue({ data: page([baseUser()]), isFetching: false, error: null, refetch: vi.fn() });
        draw({});
        await screen.findByText('tester@tpfwb.test');
        expect(screen.queryByRole('button', { name: 'Edit Test User' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Add User' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Import CSV' })).not.toBeInTheDocument();
        expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Timeline of Test User' })).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'More actions for Test User' }));
        expect((await screen.findAllByRole('menuitem')).map((item) => item.textContent)).toEqual(['History', 'Membership history']);
        await user.keyboard('{Escape}');

        await user.click(screen.getByRole('button', { name: 'View Test User' }));
        const view = screen.getByRole('dialog', { name: 'Test User' });
        const bar = within(view).getByRole('button', { name: 'Close view' }).parentElement;
        expect(bar).toContainElement(within(view).getByRole('heading', { level: 2, name: 'Test User' }));
        expect(within(view).queryByText('User')).not.toBeInTheDocument();
        expect(within(view).getByRole('link', { name: 'Open timeline' })).toBeInTheDocument();
        expect(within(view).getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual(['Close view']);
    });

    it('gives the focus back to the eye that opened the view, and to the box that was ticked', async () => {
        const user = userEvent.setup();
        setup([baseUser()]);
        const eye = screen.getByRole('button', { name: 'View Test User' });
        await user.click(eye);
        await user.keyboard('{Escape}');
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(eye).toHaveFocus();

        const box = screen.getByRole('checkbox', { name: 'Select tester@tpfwb.test' });
        await user.click(box);
        expect(box).toBeChecked();
        expect(box).toHaveFocus();
    });

    it('testExportSendsTheTestFilter', async () => {
        const user = userEvent.setup();
        setup([baseUser()]);
        await user.click(screen.getByRole('button', { name: 'Export' }));
        expect(exportMock).toHaveBeenCalledWith(expect.objectContaining({ test_users: 'hide' }));
    });

    it('testOldColumnChoiceIsIgnored', async () => {
        document.cookie = `${DEVICE_COOKIES.columns}=${encodeURIComponent(JSON.stringify({ users: { id: true } }))}; path=/`;
        setup([baseUser()]);
        await screen.findByText('tester@tpfwb.test');
        expect(screen.queryByRole('columnheader', { name: 'ID' })).not.toBeInTheDocument();
        expect(screen.getByRole('columnheader', { name: 'Actions' })).toBeInTheDocument();
    });

    it('testTicksAreClearedByASearch', async () => {
        const user = userEvent.setup();
        setup([baseUser(), baseUser({ id: 43, email: 'second@tpfwb.test' })]);
        // The search gives way to the selection bar, so the text is typed first.
        await user.type(screen.getByRole('searchbox', { name: 'Search users' }), 'x');
        await user.click(screen.getByRole('checkbox', { name: 'Select tester@tpfwb.test' }));
        await user.click(screen.getByRole('checkbox', { name: 'Select second@tpfwb.test' }));
        expect(screen.getByText('2 users selected')).toBeInTheDocument();
        expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Clear selection' }));
        await user.click(screen.getByRole('checkbox', { name: 'Select tester@tpfwb.test' }));
        await user.click(screen.getByRole('button', { name: 'Sort by Status' }));
        await waitFor(() => expect(screen.queryByRole('region', { name: 'Bulk actions' })).not.toBeInTheDocument());

        await user.type(screen.getByRole('searchbox', { name: 'Search users' }), 'x{Enter}');
        await waitFor(() => expect(lastRead().search).toBe('x'));
        expect(screen.queryByRole('region', { name: 'Bulk actions' })).not.toBeInTheDocument();
    });

    it('says that the list could not be loaded and asks again', async () => {
        const user = userEvent.setup();
        const refetch = vi.fn();
        useUsersMock.mockReturnValue({ data: undefined, isFetching: false, error: new Error('down'), refetch });
        draw({ canCreate: true });
        expect(screen.getByText('The users could not be loaded.')).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Users' })).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'Try again' }));
        expect(refetch).toHaveBeenCalledOnce();
    });

    it('testAPagePastTheEndBecomesTheLast', async () => {
        useUsersMock.mockImplementation((params: { page: number }) => {
            const answer = page(params.page === 17 ? [baseUser()] : []);
            answer.pagination = { ...answer.pagination, page: params.page, totalCount: 321, totalPages: 17 };
            return { data: answer, isPlaceholderData: false, error: null, refetch: vi.fn() };
        });
        draw({ canCreate: true }, '?page=99');
        expect(screen.queryByText('No users found')).not.toBeInTheDocument();
        expect(await screen.findByText('tester@tpfwb.test')).toBeInTheDocument();
        expect(lastRead().page).toBe(17);
    });

    it('testAnEmptyListKeepsItsText', async () => {
        const answer = page([]);
        answer.pagination = { ...answer.pagination, totalPages: 0 };
        useUsersMock.mockReset();
        useUsersMock.mockReturnValue({ data: answer, isPlaceholderData: false, error: null, refetch: vi.fn() });
        draw({ canCreate: true });
        expect(await screen.findByText('No users found')).toBeInTheDocument();
        expect(useUsersMock.mock.calls.every(([params]) => (params as { page: number }).page === 1)).toBe(true);
    });

    it('closes the view when its person is no longer among the rows', async () => {
        const user = userEvent.setup();
        setup([baseUser()]);
        await user.click(screen.getByRole('button', { name: 'View Test User' }));
        expect(screen.getByRole('dialog', { name: 'Test User' })).toBeInTheDocument();
        useUsersMock.mockReturnValue({ data: page([baseUser({ id: 7, name: 'Somebody Else' })]), error: null, refetch: vi.fn() });
        await user.click(screen.getByRole('button', { name: 'Sort by Status' }));
        await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Test User' })).not.toBeInTheDocument());
    });
});