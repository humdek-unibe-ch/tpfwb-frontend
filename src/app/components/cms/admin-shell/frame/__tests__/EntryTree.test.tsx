/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IconFileOff, IconFileText, IconTrash, IconUser, IconWorld } from '@tabler/icons-react';
import { DEVICE_COOKIES } from '../../../../../../config/cookie-names';
import { readCookieValue } from '../../../../../../utils/auth.utils';
import { resetDeviceStores } from '../../../../../store/deviceStore';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { IAdminMenuArea, IAdminMenuEntry } from '../adminMenu.types';
import { EntryTree } from '../EntryTree';

const route = vi.hoisted(() => ({ pathname: '/admin/pages/consent' }));
vi.mock('next/navigation', () => ({
    usePathname: () => route.pathname,
    useSearchParams: () => new URLSearchParams(),
}));

const STORED = DEVICE_COOKIES.menu;

function page(id: number, label: string, children?: IAdminMenuEntry[]): IAdminMenuEntry {
    return { id: `content:${id}`, label, href: `/admin/pages/${label}`, icon: IconFileText, children };
}

const PAGES: IAdminMenuArea = {
    id: 'pages',
    label: 'Pages',
    icon: IconFileText,
    href: null,
    actions: [],
    groups: [
        {
            id: 'content-pages',
            label: 'Content Pages',
            icon: IconWorld,
            entries: [page(1, 'contact'), page(2, 'diary', [page(3, 'diary-evening')]), page(4, 'study-info', [page(5, 'consent')])],
        },
        {
            id: 'deleted-pages',
            label: 'Deleted pages',
            icon: IconTrash,
            startsClosed: true,
            entries: [{ id: 'deleted:9', label: 'diary-old', href: '/admin/pages/diary-old', icon: IconFileOff, deletedAt: '2026-01-01T00:00:00Z' }],
        },
    ],
};

const USERS: IAdminMenuArea = {
    id: 'users',
    label: 'Users & Access',
    icon: IconUser,
    href: '/admin/users',
    actions: [],
    groups: [{ id: 'users', label: null, icon: null, entries: [{ id: 'nav:users', label: 'Users', href: '/admin/users', icon: IconUser }] }],
};

function renderTree(area: IAdminMenuArea = PAGES, shadeBranch = false) {
    const onOpen = vi.fn();
    const view = renderWithProviders(<EntryTree area={area} shadeBranch={shadeBranch} onOpen={onOpen} />);
    return { ...view, onOpen };
}

describe('EntryTree', () => {
    beforeEach(() => {
        resetDeviceStores();
        route.pathname = '/admin/pages/consent';
    });

    it('draws every entry as a link with its address, and marks the open one', () => {
        renderTree();
        expect(screen.getByRole('link', { name: 'contact' })).toHaveAttribute('href', '/admin/pages/contact');
        expect(screen.getByRole('link', { name: 'consent' })).toHaveAttribute('aria-current', 'page');
        expect(screen.getByRole('link', { name: 'contact' })).not.toHaveAttribute('aria-current');
    });

    it('keeps a branch open', async () => {
        const { unmount } = renderTree();
        // The branch of the open page is open, the other one is not.
        expect(screen.getByRole('button', { name: 'Collapse study-info' })).toHaveAttribute('aria-expanded', 'true');
        expect(screen.getByRole('button', { name: 'Expand diary' })).toHaveAttribute('aria-expanded', 'false');
        expect(screen.queryByRole('link', { name: 'diary-evening' })).toBeNull();

        await userEvent.click(screen.getByRole('button', { name: 'Expand diary' }));
        expect(screen.getByRole('button', { name: 'Collapse diary' })).toHaveAttribute('aria-expanded', 'true');
        expect(JSON.parse(readCookieValue(STORED) ?? '')).toEqual(['content:4', 'content:2']);
        unmount();

        // On another screen, later: both are still open.
        route.pathname = '/admin/pages/contact';
        renderTree();
        expect(screen.getByRole('link', { name: 'diary-evening' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'consent' })).toBeInTheDocument();
    });

    it('lets the person fold the branch of the open page', async () => {
        renderTree();
        await userEvent.click(screen.getByRole('button', { name: 'Collapse study-info' }));
        expect(screen.getByRole('button', { name: 'Expand study-info' })).toHaveAttribute('aria-expanded', 'false');
        expect(screen.queryByRole('link', { name: 'consent' })).toBeNull();
    });

    it('starts with Content Pages open and Deleted pages closed, and opens Deleted pages for a deleted page', async () => {
        const { unmount } = renderTree();
        expect(screen.getByRole('button', { name: 'Content Pages' })).toHaveAttribute('aria-expanded', 'true');
        expect(screen.getByRole('button', { name: 'Deleted pages' })).toHaveAttribute('aria-expanded', 'false');
        await userEvent.click(screen.getByRole('button', { name: 'Content Pages' }));
        expect(screen.queryByRole('link', { name: 'contact' })).toBeNull();
        unmount();

        route.pathname = '/admin/pages/diary-old';
        renderTree();
        expect(screen.getByRole('button', { name: 'Content Pages' })).toHaveAttribute('aria-expanded', 'false');
        expect(screen.getByRole('link', { name: 'diary-old' })).toHaveAttribute('aria-current', 'page');
        expect(screen.getByTestId('deleted-badge')).toHaveTextContent('Deleted');
    });

    it('survives a broken value in the browser', () => {
        document.cookie = `${STORED}=${encodeURIComponent('{x')}; path=/`;
        renderTree();
        expect(screen.getByRole('button', { name: 'Content Pages' })).toHaveAttribute('aria-expanded', 'true');
    });

    it('says when a group has no entry', () => {
        renderTree({ ...PAGES, groups: [{ ...PAGES.groups[0], entries: [], emptyText: 'No pages yet' }] });
        expect(screen.getByText('No pages yet')).toBeInTheDocument();
    });

    it('shades the branch of the open page only when the person wants it', () => {
        const { unmount, container } = renderTree(PAGES, true);
        expect(container.querySelectorAll('[data-shaded]')).toHaveLength(1);
        expect(container.querySelector('[data-shaded]')).toHaveTextContent('study-info');
        unmount();
        expect(renderTree().container.querySelectorAll('[data-shaded]')).toHaveLength(0);
    });

    it('says that an entry was opened here, not when it goes to a new tab', () => {
        const { onOpen } = renderTree(USERS);
        const link = screen.getByRole('link', { name: 'Users' });
        link.addEventListener('click', (event) => event.preventDefault());
        fireEvent.click(link, { ctrlKey: true });
        expect(onOpen).not.toHaveBeenCalled();
        fireEvent.click(link);
        expect(onOpen).toHaveBeenCalledTimes(1);
    });
});
