/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';

/**
 * The admin shortcut is chrome layered over an arbitrary public page, so its
 * affordance matters as much as its target: it must be a real link (so it is
 * announced as one, and supports middle-click / open-in-new-tab) carrying a
 * visible label rather than a bare coloured icon, and it must stay out of the
 * top-left corner already occupied by the debug button. The server's `can_edit`
 * decides whether it is drawn; the link opens the page of the answer.
 */
const auth = vi.hoisted(() => ({
    hasAdminAccess: true,
}));

vi.mock('../../../../hooks/useAuth', () => ({
    useAuth: () => ({ hasAdminAccess: () => auth.hasAdminAccess }),
}));

import { renderWithProviders } from '../../../../test-utils/renderWithProviders';
import { AdminEditCornerButton } from './AdminEditCornerButton';

describe('AdminEditCornerButton', () => {
    beforeEach(() => {
        auth.hasAdminAccess = true;
    });

    it('renders a labelled link into the admin editor of the current page', () => {
        renderWithProviders(<AdminEditCornerButton page={{ keyword: 'qa_pra4', can_edit: true }} />);

        const link = screen.getByRole('link', { name: 'Edit this page in Admin' });
        expect(link).toHaveAttribute('href', '/admin/pages/qa_pra4');
        // The visible label is what makes the shortcut self-explanatory.
        expect(link).toHaveTextContent('Edit page');
    });

    it('sits in the bottom-right, clear of the site header', () => {
        renderWithProviders(<AdminEditCornerButton page={{ keyword: 'qa_pra4', can_edit: true }} />);

        const link = screen.getByRole('link', { name: 'Edit this page in Admin' });
        expect(link.style.position).toBe('fixed');
        expect(link.style.bottom).toBe('3vh');
        expect(link.style.right).toBe('16px');
    });

    it('draws nothing without the right', () => {
        const { rerender } = renderWithProviders(
            <AdminEditCornerButton page={{ keyword: 'qa_pra4', can_edit: false }} />,
        );
        expect(screen.queryByRole('link', { name: 'Edit this page in Admin' })).not.toBeInTheDocument();

        rerender(<AdminEditCornerButton page={null} />);
        expect(screen.queryByRole('link', { name: 'Edit this page in Admin' })).not.toBeInTheDocument();

        rerender(<AdminEditCornerButton page={{ keyword: 'qa_pra4', can_edit: true, should_fallback: false }} />);
        expect(screen.queryByRole('link', { name: 'Edit this page in Admin' })).not.toBeInTheDocument();

        auth.hasAdminAccess = false;
        rerender(<AdminEditCornerButton page={{ keyword: 'qa_pra4', can_edit: true }} />);
        expect(screen.queryByRole('link', { name: 'Edit this page in Admin' })).not.toBeInTheDocument();
    });
});
