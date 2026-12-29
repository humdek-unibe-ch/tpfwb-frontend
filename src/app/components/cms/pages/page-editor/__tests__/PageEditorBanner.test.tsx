/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { IPageEditLock } from '../../../../../../hooks/usePageEditLock';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';

const state = vi.hoisted(() => ({ rights: {} as Record<string, unknown>, holdsUpdate: true }));
vi.mock('../../page-rights/PageRightsContext', async (original) => ({
    ...(await original<object>()),
    usePageEditRights: () => state.rights,
}));
vi.mock('../../../../../../hooks/useUserData', () => ({
    useAuthUser: () => ({ permissionChecker: { hasPermission: () => state.holdsUpdate } }),
}));

import { PageEditorBanner } from '../PageEditorBanner';

const takeOver = vi.fn(async () => undefined);
const retry = vi.fn(async () => undefined);
function lockIs(over: Partial<IPageEditLock>, canUpdate = false) {
    const lock = { phase: 'blocked', holder: { name: 'Lena Brunner' }, reason: 'held_by_other', watchOnly: false, isWorking: false, takeOver, retry, ...over };
    state.rights = { canUpdate, isKnown: true, lock };
}

beforeEach(() => {
    vi.clearAllMocks();
    state.holdsUpdate = true;
});

describe('PageEditorBanner', () => {
    it('names who is editing and asks before it takes over', async () => {
        lockIs({});
        renderWithProviders(<PageEditorBanner />);
        expect(screen.getByRole('status')).toHaveTextContent('Lena Brunner is editing this page.');
        await userEvent.click(screen.getByRole('button', { name: 'Take over' }));
        expect(takeOver).not.toHaveBeenCalled();
        const dialog = within(await screen.findByRole('dialog'));
        await userEvent.click(dialog.getByRole('button', { name: 'Take over' }));
        expect(takeOver).toHaveBeenCalledTimes(1);
    });

    it('goes on at once after the session ended or when nobody edits', async () => {
        lockIs({ reason: 'idle' });
        const { unmount } = renderWithProviders(<PageEditorBanner />);
        expect(screen.getByRole('status')).toHaveTextContent('Your editing session ended.');
        await userEvent.click(screen.getByRole('button', { name: 'Continue editing' }));
        expect(takeOver).toHaveBeenCalledTimes(1);
        unmount();

        lockIs({ reason: 'free' });
        renderWithProviders(<PageEditorBanner />);
        await userEvent.click(screen.getByRole('button', { name: 'Start editing' }));
        expect(retry).toHaveBeenCalledTimes(1);
    });

    it('offers nothing to who may only publish or delete', () => {
        lockIs({ watchOnly: true });
        renderWithProviders(<PageEditorBanner />);
        expect(screen.getByRole('status')).toHaveTextContent('Lena Brunner is editing this page.');
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('tells a reader what is missing, and an editor nothing', async () => {
        lockIs({ phase: 'off' });
        const { unmount } = renderWithProviders(<PageEditorBanner />);
        await userEvent.hover(screen.getByText('Read only. You may look at this page but not change it.'));
        expect(await screen.findByRole('tooltip')).toHaveTextContent('Your roles have no update grant on this page');
        unmount();

        lockIs({ phase: 'holding' }, true);
        renderWithProviders(<PageEditorBanner />);
        expect(screen.queryByRole('status')).toBeNull();
    });
});
