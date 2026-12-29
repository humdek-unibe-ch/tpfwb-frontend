/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { type ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { IEditorRights } from '../editor.types';
import { EditorTitleRow } from '../EditorTitleRow';

const EVERY_RIGHT: IEditorRights = {
    canPublish: true, canDeletePage: true, canExport: true, canCreatePage: true, canReadVersions: true, canCompare: true,
};
const NO_RIGHT: IEditorRights = {
    canPublish: false, canDeletePage: false, canExport: false, canCreatePage: false, canReadVersions: false, canCompare: false,
};

function renderRow(over: Partial<ComponentProps<typeof EditorTitleRow>> = {}) {
    const props = {
        name: 'consent-minors',
        state: 'changed' as const,
        lastPublished: '22 Dec, 14:10',
        rights: EVERY_RIGHT,
        isUnsaved: false,
        lockReason: null,
        webHref: '/consent/minors',
        livePreviewHref: '/admin/preview/consent-minors',
        isPreviewOpen: false,
        isPublishing: false,
        onPreview: vi.fn(),
        onPublish: vi.fn(),
        onCompare: vi.fn(),
        onVersions: vi.fn(),
        onExport: vi.fn(),
        onCreateChild: vi.fn(),
        onDelete: vi.fn(),
        ...over,
    };
    const { unmount } = renderWithProviders(<EditorTitleRow {...props} />);
    return { ...props, unmount };
}

const publish = () => screen.getByRole('button', { name: 'Publish' });

async function openMenu(button: string) {
    await userEvent.click(screen.getByRole('button', { name: button }));
    return within(await screen.findByRole('menu'));
}
const entriesIn = (menu: Awaited<ReturnType<typeof openMenu>>) =>
    menu.getAllByRole('menuitem').map((entry) => entry.textContent);

describe('EditorTitleRow', () => {
    it('says the state and when the page was last published', async () => {
        const changed = renderRow();
        const menu = await openMenu('Unpublished changes');
        expect(menu.getByText('Last published 22 Dec, 14:10')).toBeInTheDocument();
        expect(entriesIn(menu)).toEqual(['Compare', 'Version history']);
        fireEvent.click(menu.getByRole('menuitem', { name: 'Compare' }));
        expect(changed.onCompare).toHaveBeenCalledTimes(1);
        changed.unmount();

        const published = renderRow({ state: 'published' });
        expect(entriesIn(await openMenu('Published'))).toEqual(['Version history']);
        published.unmount();

        renderRow({ state: 'never', lastPublished: null });
        expect((await openMenu('Not published yet')).getByText('Never published')).toBeInTheDocument();
    });

    it('fills Publish only when it can be pressed and nothing is unsaved', async () => {
        const ready = renderRow();
        expect(publish()).toHaveAttribute('data-variant', 'filled');
        fireEvent.click(publish());
        expect(ready.onPublish).toHaveBeenCalledTimes(1);
        ready.unmount();

        const typing = renderRow({ isUnsaved: true });
        expect(publish()).toHaveAttribute('data-variant', 'default');
        fireEvent.click(publish());
        expect(typing.onPublish).toHaveBeenCalledTimes(1);
        typing.unmount();

        const done = renderRow({ state: 'published' });
        expect(publish()).toHaveAttribute('data-variant', 'default');
        expect(publish()).toHaveAttribute('aria-disabled', 'true');
        fireEvent.click(publish());
        expect(done.onPublish).not.toHaveBeenCalled();
        await userEvent.hover(publish());
        expect(await screen.findByRole('tooltip')).toHaveTextContent('Nothing to publish');
    });

    it('waits for the state instead of guessing it', () => {
        const { onPublish } = renderRow({ state: null });
        expect(screen.queryByText('Published')).toBeNull();
        expect(publish()).toHaveAttribute('aria-disabled', 'true');
        fireEvent.click(publish());
        expect(onPublish).not.toHaveBeenCalled();
    });

    it('opens the web page and the live preview in a new tab, and marks Preview while it is open', async () => {
        const props = renderRow({ isPreviewOpen: true });
        const preview = screen.getByRole('button', { name: 'Preview' });
        expect(preview).toHaveAttribute('aria-pressed', 'true');
        fireEvent.click(preview);
        expect(props.onPreview).toHaveBeenCalledTimes(1);
        for (const [word, href] of [['Open web page', '/consent/minors'], ['Live preview', '/admin/preview/consent-minors']]) {
            expect(screen.getByRole('link', { name: word })).toHaveAttribute('href', href);
            expect(screen.getByRole('link', { name: word })).toHaveAttribute('target', '_blank');
        }
        const menu = await openMenu('More for this page');
        expect(entriesIn(menu)).toEqual(['Export all sections', 'Create child page', 'Delete page']);
        fireEvent.click(menu.getByRole('menuitem', { name: 'Delete page' }));
        expect(props.onDelete).toHaveBeenCalledTimes(1);
    });

    it('turns Publish and Delete page off while somebody else edits', async () => {
        const { onPublish, onDelete } = renderRow({ lockReason: 'Lena Brunner is editing this page' });
        expect(publish()).toHaveAttribute('data-variant', 'default');
        fireEvent.click(publish());
        expect(onPublish).not.toHaveBeenCalled();
        await userEvent.hover(publish());
        expect(await screen.findByRole('tooltip')).toHaveTextContent('Lena Brunner is editing this page');
        const remove = (await openMenu('More for this page')).getByRole('menuitem', { name: 'Delete page' });
        expect(remove).toHaveAttribute('aria-disabled', 'true');
        fireEvent.click(remove);
        expect(onDelete).not.toHaveBeenCalled();
    });

    it('draws nothing a person has no right to', () => {
        renderRow({ rights: NO_RIGHT, livePreviewHref: undefined });
        expect(screen.queryByText('Unpublished changes')).toBeNull();
        expect(screen.getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual(['Preview']);
        expect(screen.getAllByRole('link').map((link) => link.getAttribute('aria-label'))).toEqual(['Open web page']);
    });
});
