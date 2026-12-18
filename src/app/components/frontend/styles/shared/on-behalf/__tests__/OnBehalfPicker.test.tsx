/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../../test-utils/renderWithProviders';
import type { IManagedUsersData, IManagedUsersQuery } from '@tpfwb/shared';

const pageOne: IManagedUsersData = {
    items: [
        { id: '4a3c9d2e-0e5b-4c8f-9a32-1d7e6b5f4c20', label: 'Alice Analyst' },
        { id: '5b4d8e2a-1c6f-4d9a-8b43-2e8f7c6d5a41', label: 'Bob Builder' },
    ],
    total: 3,
    page: 1,
    page_size: 20,
};
const pageTwo: IManagedUsersData = {
    items: [{ id: '6c5e9f3b-2d70-4eab-9c54-3f908d7e6b52', label: 'Carol Coach' }],
    total: 3,
    page: 2,
    page_size: 20,
};

const useManagedUsersMock = vi.fn();

vi.mock('../../../../../../../hooks/useManagedUsers', () => ({
    useManagedUsers: (query: IManagedUsersQuery) => useManagedUsersMock(query),
}));

import { OnBehalfPicker } from '../OnBehalfPicker';

beforeEach(() => {
    useManagedUsersMock.mockReset();
    useManagedUsersMock.mockImplementation((query: IManagedUsersQuery) => {
        if (query.search === 'none') {
            return {
                data: { items: [], total: 0, page: 1, page_size: 20 },
                isLoading: false,
                isFetching: false,
                isSuccess: true,
            };
        }
        return {
            data: query.page === 2 ? pageTwo : pageOne,
            isLoading: false,
            isFetching: false,
            isSuccess: true,
        };
    });
});

describe('OnBehalfPicker', () => {
    it('shows only managed users from the API without client-side filtering', async () => {
        const user = userEvent.setup();
        renderWithProviders(
            <OnBehalfPicker participant={null} onParticipantChange={vi.fn()} />,
        );
        await user.click(screen.getByTestId('on-behalf-trigger'));
        await waitFor(() => expect(screen.getByText('Alice Analyst')).toBeInTheDocument());
        expect(screen.getByText('Bob Builder')).toBeInTheDocument();
        expect(screen.queryByText('Invented Person')).not.toBeInTheDocument();
    });

    it('sends on_behalf_of', async () => {
        const user = userEvent.setup();
        const onParticipantChange = vi.fn();
        renderWithProviders(
            <OnBehalfPicker participant={null} onParticipantChange={onParticipantChange} />,
        );
        await user.click(screen.getByTestId('on-behalf-trigger'));
        await waitFor(() => expect(screen.getByText('Alice Analyst')).toBeInTheDocument());
        await user.click(screen.getByText('Alice Analyst'));
        expect(onParticipantChange).toHaveBeenCalledWith({
            userId: '4a3c9d2e-0e5b-4c8f-9a32-1d7e6b5f4c20',
            label: 'Alice Analyst',
        });
    });

    it('sends search to the managed-users query', async () => {
        const user = userEvent.setup();
        renderWithProviders(
            <OnBehalfPicker participant={null} onParticipantChange={vi.fn()} />,
        );
        await user.click(screen.getByTestId('on-behalf-trigger'));
        await user.type(screen.getByLabelText(/search/i), 'ali');
        await waitFor(() =>
            expect(useManagedUsersMock).toHaveBeenCalledWith(expect.objectContaining({ search: 'ali' })),
        );
    });

    it('load more requests the next page', async () => {
        const user = userEvent.setup();
        renderWithProviders(
            <OnBehalfPicker participant={null} onParticipantChange={vi.fn()} />,
        );
        await user.click(screen.getByTestId('on-behalf-trigger'));
        await waitFor(() => expect(screen.getByTestId('on-behalf-load-more')).toBeInTheDocument());
        await user.click(screen.getByTestId('on-behalf-load-more'));
        await waitFor(() =>
            expect(useManagedUsersMock).toHaveBeenCalledWith(expect.objectContaining({ page: 2 })),
        );
        await waitFor(() => expect(screen.getByText('Carol Coach')).toBeInTheDocument());
    });

    it('shows empty state when the API returns no rows', async () => {
        useManagedUsersMock.mockImplementation(() => ({
            data: { items: [], total: 0, page: 1, page_size: 20 },
            isLoading: false,
            isFetching: false,
            isSuccess: true,
        }));
        const user = userEvent.setup();
        renderWithProviders(
            <OnBehalfPicker participant={null} onParticipantChange={vi.fn()} />,
        );
        await user.click(screen.getByTestId('on-behalf-trigger'));
        await waitFor(() => expect(screen.getByText('No participants found')).toBeInTheDocument());
    });
});