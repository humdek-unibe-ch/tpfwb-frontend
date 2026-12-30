/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { IconFileText, IconPlus } from '@tabler/icons-react';
import type { IAdminLook, IDisplaySettingsPatch, TAdminLayout } from '@tpfwb/shared';
import { DEFAULT_ADMIN_LOOK } from '../../../../../../config/admin-look.config';
import { REACT_QUERY_CONFIG } from '../../../../../../config/react-query.config';
import { server } from '../../../../../../test-utils/msw/server';
import { createTestQueryClient, renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { DEFAULT_DISPLAY, userDataEnvelope } from '../../../../../../test-utils/userData';
import { resetDeviceStores } from '../../../../../store/deviceStore';
import { SettingsFrame } from '../../../pages/page-editor/SettingsFrame';
import type { IAdminMenuArea, IAdminMenuEntry, TAdminMenuAreaId } from '../adminMenu.types';

const state = vi.hoisted(() => ({
    pathname: '/admin/users',
    debug: true,
    isBusy: false,
    areas: [] as unknown[],
    createPage: vi.fn(),
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
    usePathname: () => state.pathname,
    useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@refinedev/core', () => ({ useLogout: () => ({ mutate: vi.fn() }) }));
vi.mock('../useAdminMenu', () => ({
    useAdminMenu: () => ({
        areas: state.isBusy ? [] : state.areas,
        isBusy: state.isBusy,
        dialogs: null,
        searchData: {},
        deletedPages: [],
    }),
}));
vi.mock('../../../../../../config/debug.config', async (importOriginal) => {
    const original = await importOriginal<{ DEBUG_CONFIG: object }>();
    return { ...original, DEBUG_CONFIG: { ...original.DEBUG_CONFIG, get enabled() { return state.debug; } } };
});

import { AdminShell } from '../../AdminShell';
import { AdminLookProvider } from '../../look/AdminLookProvider';
import { areasBehindMore, menuWidth } from '../frameSizes';

const PREVIEW = 'Published: showing published content, click to show draft';
const LAYOUTS: TAdminLayout[] = ['rail', 'one', 'two'];

function entry(id: string, label: string, href: string): IAdminMenuEntry {
    return { id, label, href, icon: IconFileText };
}

function area(id: TAdminMenuAreaId, label: string, entries: IAdminMenuEntry[], more: Partial<IAdminMenuArea> = {}): IAdminMenuArea {
    const groups = entries.length > 0 ? [{ id, label: null, icon: null, entries }] : [];
    return { id, label, icon: IconFileText, href: entries[0]?.href ?? '/admin', groups, actions: [], ...more };
}

const AREAS: IAdminMenuArea[] = [
    area('dashboard', 'Dashboard', []),
    area('cms-apps', 'CMS Apps', [entry('a', 'All apps', '/admin/cms-apps')]),
    area('app-configs', 'App configs', [entry('b', 'All apps', '/admin/cms-apps'), entry('c', 'News', '/admin/cms-apps/news')]),
    area('pages', 'Pages', [entry('content:1', 'home', '/admin/pages/home')], {
        href: null,
        actions: [{ id: 'create-page', label: 'Create page', shortLabel: 'Create page', icon: IconPlus, onClick: state.createPage }],
    }),
    area('users', 'Users & Access', [entry('nav:users', 'Users', '/admin/users'), entry('nav:groups', 'Groups', '/admin/groups')]),
];

/** What the browser sent to the account, in order. */
const sent: IDisplaySettingsPatch[] = [];

/** What the page editor adds to the screen for the keys: a button to stand on, and the field search of its settings. */
function PageEditor() {
    return (
        <div>
            <button type="button">A section</button>
            <SettingsFrame icon={null} name="A section" isUnsaved={false} isSaving={false} canEdit onSave={() => undefined} menu={[]}>
                {() => null}
            </SettingsFrame>
        </div>
    );
}

function renderFrame(layout: TAdminLayout, look: Partial<IAdminLook> = {}, screenContent: ReactNode = <div>content</div>) {
    const admin = { ...DEFAULT_ADMIN_LOOK, layout, ...look };
    let display = { ...DEFAULT_DISPLAY, admin };
    server.use(
        http.put('*/api/auth/user/display-settings', async ({ request }) => {
            const patch = (await request.json()) as IDisplaySettingsPatch;
            sent.push(patch);
            display = { ...display, admin: { ...display.admin, ...patch.admin } };
            return HttpResponse.json(userDataEnvelope(display));
        }),
    );
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(REACT_QUERY_CONFIG.QUERY_KEYS.USER_DATA, userDataEnvelope(display));
    return renderWithProviders(
        <AdminLookProvider initialLook={admin}>
            <AdminShell>{screenContent}</AdminShell>
        </AdminLookProvider>,
        { queryClient },
    );
}

const menu = () => screen.getByRole('navigation', { name: 'Admin navigation' });
/** `first` stands before `second` in the document. */
const isBefore = (first: HTMLElement, second: HTMLElement) =>
    Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING);

describe('the frames', () => {
    beforeEach(() => {
        resetDeviceStores();
        sent.length = 0;
        state.pathname = '/admin/users';
        state.debug = true;
        state.isBusy = false;
        state.areas = AREAS;
        state.createPage.mockClear();
        Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1440 });
    });

    describe.each(LAYOUTS)('layout %s', (layout) => {
        it.each([false, true])('has one menu with every area, and the foot items in order (collapsed: %s)', (menu_collapsed) => {
            renderFrame(layout, { menu_collapsed });

            // `getByRole` fails when there are two.
            expect(menu()).toHaveAttribute('aria-busy', 'false');
            for (const { label } of AREAS) {
                expect(within(menu()).getByText(label)).toBeInTheDocument();
            }
            const debug = screen.getByRole('button', { name: 'Debug Menu' });
            const preview = screen.getByRole('button', { name: PREVIEW });
            const person = screen.getByRole('button', { name: /QA Admin/ });
            expect(debug).toHaveTextContent('Debug');
            expect(preview).toHaveTextContent('Published');
            expect(isBefore(debug, preview)).toBe(true);
            expect(isBefore(preview, person)).toBe(true);
            expect(screen.getByRole('button', { name: menu_collapsed ? 'Expand menu' : 'Collapse menu' })).toBeInTheDocument();
        });

        it('has no Debug while debug is off, and one click shows the drafts', async () => {
            state.debug = false;
            renderFrame(layout);
            expect(screen.queryByRole('button', { name: 'Debug Menu' })).toBeNull();
            await userEvent.click(screen.getByRole('button', { name: PREVIEW }));
            expect(screen.getByRole('button', { name: /showing draft content/ })).toHaveTextContent('Drafts');
        });

        it('folds with its button and with Ctrl+B, and saves both', async () => {
            renderFrame(layout);
            await userEvent.click(screen.getByRole('button', { name: 'Collapse menu' }));
            expect(await screen.findByRole('button', { name: 'Expand menu' })).toBeInTheDocument();
            fireEvent.keyDown(document.documentElement, { key: 'b', code: 'KeyB', ctrlKey: true });
            expect(await screen.findByRole('button', { name: 'Collapse menu' })).toBeInTheDocument();
            await waitFor(() => expect(sent).toEqual([{ admin: { menu_collapsed: true } }, { admin: { menu_collapsed: false } }]));
        });

        it('Ctrl+K puts the cursor in the search, from a collapsed menu too', async () => {
            renderFrame(layout, { menu_collapsed: true });
            fireEvent.keyDown(document.documentElement, { key: 'k', code: 'KeyK', ctrlKey: true });
            await waitFor(() => expect(screen.getByRole('textbox', { name: 'Search' })).toHaveFocus());
        });

        it('Ctrl+K in the page editor goes to the admin search only', async () => {
            renderFrame(layout, {}, <PageEditor />);
            const fieldSearch = screen.getByRole('searchbox', { name: 'Search fields' });
            const fieldSearchFocused = vi.fn();
            fieldSearch.addEventListener('focus', fieldSearchFocused);
            const section = screen.getByRole('button', { name: 'A section' });
            act(() => section.focus());

            fireEvent.keyDown(section, { key: 'k', code: 'KeyK', ctrlKey: true });
            await waitFor(() => expect(screen.getByRole('textbox', { name: 'Search' })).toHaveFocus());
            expect(fieldSearchFocused).toHaveBeenCalledTimes(0);

            act(() => section.focus());
            fireEvent.keyDown(section, { key: '/', code: 'Slash' });
            expect(fieldSearch).toHaveFocus();
        });

        it('keeps the list at the name open while another layout is chosen in it', async () => {
            renderFrame(layout);
            await userEvent.click(screen.getByRole('button', { name: /QA Admin/ }));
            const other = layout === 'two' ? 'One menu' : 'Two levels';
            await userEvent.click(await screen.findByRole('radio', { name: other, hidden: true }));
            await waitFor(() => expect(screen.getByRole('radio', { name: other, hidden: true })).toBeChecked());
        });

        it('shows grey bars and says it is busy while the menu is being built', () => {
            state.isBusy = true;
            renderFrame(layout);
            expect(menu()).toHaveAttribute('aria-busy', 'true');
            expect(screen.getAllByTestId('menu-bars').length).toBeGreaterThan(0);
        });
    });

    describe.each(['rail', 'two'] as const)('the areas of layout %s', (layout) => {
        it('Pages shows its pages and leaves the screen; the other areas are links to their first screen', async () => {
            renderFrame(layout);
            expect(screen.getByRole('link', { name: 'Users' })).toHaveAttribute('aria-current', 'page');
            expect(screen.queryByRole('link', { name: 'home' })).toBeNull();

            await userEvent.click(within(menu()).getByRole('button', { name: 'Pages' }));
            expect(screen.getByRole('link', { name: 'home' })).toHaveAttribute('href', '/admin/pages/home');
            await userEvent.click(screen.getByRole('button', { name: 'Create page' }));
            expect(state.createPage).toHaveBeenCalledTimes(1);

            expect(within(menu()).getByRole('link', { name: 'Users & Access' })).toHaveAttribute('href', '/admin/users');
        });

        it('App configs shows its own entries, although its first screen is the one of CMS Apps', () => {
            state.pathname = '/admin/cms-apps';
            renderFrame(layout);
            expect(screen.queryByRole('link', { name: 'News' })).toBeNull();
            const link = within(menu()).getByRole('link', { name: 'App configs' });
            link.addEventListener('click', (event) => event.preventDefault());
            fireEvent.click(link);
            expect(screen.getByRole('link', { name: 'News' })).toHaveAttribute('href', '/admin/cms-apps/news');
        });

        it('Dashboard has no entries', () => {
            state.pathname = '/admin';
            renderFrame(layout);
            expect(screen.queryByRole('link', { name: 'Users' })).toBeNull();
            expect(within(menu()).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'true');
        });

        it('collapsed, an area opens its entries as links, and following one closes the list', async () => {
            renderFrame(layout, { menu_collapsed: true });
            await userEvent.click(within(menu()).getByRole('button', { name: 'Users & Access' }));
            const link = await screen.findByRole('link', { name: 'Groups', hidden: true });
            expect(link).toHaveAttribute('href', '/admin/groups');
            link.addEventListener('click', (event) => event.preventDefault());
            fireEvent.click(link);
            await waitFor(() => expect(screen.queryByRole('link', { name: 'Groups', hidden: true })).toBeNull());
        });
    });

    it('the icon bar on Dashboard has the search in its column, and Expand and Search open it', async () => {
        state.pathname = '/admin';
        renderFrame('rail', { menu_collapsed: true });
        // The drawer of the phone holds a search only while it is open.
        expect(screen.queryByRole('textbox', { name: 'Search' })).toBeNull();

        await userEvent.click(within(menu()).getByRole('button', { name: 'Expand menu' }));
        expect(await screen.findByRole('textbox', { name: 'Search' })).not.toHaveFocus();

        await userEvent.click(within(menu()).getByRole('button', { name: 'Collapse menu' }));
        await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Search' })).toBeNull());

        await userEvent.click(within(menu()).getByRole('button', { name: /^Search/ }));
        await waitFor(() => expect(screen.getByRole('textbox', { name: 'Search' })).toHaveFocus());
    });

    it('the one menu folds its areas in place, with the actions of Pages as icons', async () => {
        renderFrame('one');
        expect(screen.getByRole('link', { name: 'home' })).toBeInTheDocument();
        await userEvent.click(screen.getByRole('button', { name: 'Pages' }));
        expect(screen.queryByRole('link', { name: 'home' })).toBeNull();
        await userEvent.click(screen.getByRole('button', { name: 'Create page' }));
        expect(state.createPage).toHaveBeenCalledTimes(1);
        expect(screen.getByRole('button', { name: 'CMS Apps' })).toHaveAttribute('aria-expanded', 'false');
    });

    it('two levels puts what finds no room behind More, and shows its name when it is open', async () => {
        renderFrame('two');
        expect(screen.queryByRole('button', { name: 'More areas' })).toBeNull();
        act(() => {
            Object.defineProperty(window, 'innerWidth', { configurable: true, value: 780 });
            window.dispatchEvent(new Event('resize'));
        });
        const more = screen.getByRole('button', { name: 'Users & Access, more areas' });
        expect(more).toHaveTextContent('Users & Access');
        await userEvent.click(more);
        expect(await screen.findByRole('link', { name: 'CMS Apps', hidden: true })).toHaveAttribute('href', '/admin/cms-apps');
    });
});

describe('the sizes of the frame', () => {
    const ALL: TAdminMenuAreaId[] = ['dashboard', 'cms-apps', 'app-configs', 'pages', 'menus', 'users', 'content', 'automation', 'system'];

    it('gives each layout its width', () => {
        expect(LAYOUTS.map((layout) => menuWidth(layout, false, true))).toEqual([350, 300, 270]);
        expect(LAYOUTS.map((layout) => menuWidth(layout, true, true))).toEqual([80, 80, 0]);
        expect(LAYOUTS.map((layout) => menuWidth(layout, false, false))).toEqual([350, 300, 0]);
    });

    it('hides no area on a common desktop, and the later ones first when it gets narrow', () => {
        expect(areasBehindMore(ALL, 'users', 1440, true)).toEqual([]);
        expect(areasBehindMore(ALL, 'dashboard', 1280, true)).toEqual(['system', 'automation', 'content']);
        expect(areasBehindMore(ALL, 'dashboard', 780, true)).not.toContain('pages');
        // A person with few areas has room for all of them.
        expect(areasBehindMore(['dashboard', 'pages'], 'pages', 780, false)).toEqual([]);
    });
});
