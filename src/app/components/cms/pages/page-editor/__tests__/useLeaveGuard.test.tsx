/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import { leaveTo } from '../../../../../../utils/leave-guard';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

import { useLeaveGuard } from '../useLeaveGuard';

const USERS = '/admin/users';
const A_SECTION = '/admin/pages/x/5';

function Editor({ isUnsaved }: { isUnsaved: boolean }) {
    const { leave, waiting, stay } = useLeaveGuard(isUnsaved);
    return (
        <>
            <a {...{ href: USERS }}>Users</a>
            <a {...{ href: USERS }} target="_blank" rel="noreferrer">In a new tab</a>
            <a {...{ href: A_SECTION }} data-section-row onClick={(event) => event.preventDefault()}>A row</a>
            <button type="button" onClick={() => leave(() => push('/next'))}>Next</button>
            {waiting && <div role="alert"><button type="button" onClick={waiting.go}>Go</button><button type="button" onClick={stay}>Stay</button></div>}
        </>
    );
}

beforeEach(() => push.mockClear());

describe('leaving with unsaved text', () => {
    it('asks nothing while everything is saved', () => {
        renderWithProviders(<Editor isUnsaved={false} />);
        fireEvent.click(screen.getByRole('button', { name: 'Next' }));
        expect(push).toHaveBeenCalledExactlyOnceWith('/next');
        leaveTo(() => push('/search'));
        expect(push).toHaveBeenLastCalledWith('/search');
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('asks for a link of the menu, the admin search and closing the tab, and goes only on the answer', () => {
        const { unmount } = renderWithProviders(<Editor isUnsaved />);
        // `fireEvent` answers false when the browser does not follow the link.
        expect(fireEvent.click(screen.getByRole('link', { name: 'Users' }))).toBe(false);
        expect(push).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Go' }));
        expect(push).toHaveBeenCalledExactlyOnceWith('/admin/users');
        fireEvent.click(screen.getByRole('button', { name: 'Stay' }));
        expect(screen.queryByRole('alert')).toBeNull();

        const closing = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(closing);
        expect(closing.defaultPrevented).toBe(true);

        unmount();
        leaveTo(() => push('/search'));
        expect(push).toHaveBeenLastCalledWith('/search');
    });

    it('leaves a new tab and the rows of the tree alone', () => {
        renderWithProviders(<Editor isUnsaved />);
        fireEvent.click(screen.getByRole('link', { name: 'In a new tab' }));
        fireEvent.click(screen.getByRole('link', { name: 'A row' }));
        fireEvent.click(screen.getByRole('link', { name: 'Users' }), { ctrlKey: true });
        expect(screen.queryByRole('alert')).toBeNull();
    });
});
