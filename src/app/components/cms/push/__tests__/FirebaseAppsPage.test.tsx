/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { IFirebaseApp } from '../../../../../shared';

const app: IFirebaseApp = {
    id: 3,
    app_id: 'ch.unibe.qa',
    label: 'QA study',
    project_id: 'qa-project',
    key_hint: 'ab12',
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-02T00:00:00Z',
};

const { permissionChecker } = vi.hoisted(() => ({
    permissionChecker: {
        hasPermission: vi.fn((p: string) => p === 'admin.push.read' || p === 'admin.push.update'),
    },
}));

vi.mock('../../../../../hooks/useUserData', () => ({
    useAuthUser: () => ({ permissionChecker }),
}));

vi.mock('../../../../../hooks/useFirebaseApps', () => ({
    useFirebaseApps: () => ({
        data: [app],
        isLoading: false,
        error: null,
    }),
    useCreateFirebaseApp: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useUpdateFirebaseApp: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useDeleteFirebaseApp: () => ({ mutateAsync: vi.fn(), isPending: false }),
    useRestoreFirebaseApp: () => ({ mutateAsync: vi.fn(), isPending: false }),
    FIREBASE_APPS_QUERY_KEY: ['admin-push-apps'],
}));

vi.mock('../../../../../hooks/useRevisionHistory', () => ({
    useRevisionHistory: () => ({
        data: { items: [], pagination: { page: 1, page_size: 20, total: 0 } },
        isLoading: false,
    }),
}));

import { FirebaseAppsPage } from '../FirebaseAppsPage';

function wrap(ui: ReactNode) {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(
        <QueryClientProvider client={client}>
            <MantineProvider>{ui}</MantineProvider>
        </QueryClientProvider>,
    );
}

beforeEach(() => {
    permissionChecker.hasPermission.mockImplementation(
        (p: string) => p === 'admin.push.read' || p === 'admin.push.update',
    );
});

describe('FirebaseAppsPage', () => {
    it('never shows a key; the form has an empty key field', async () => {
        const user = userEvent.setup();
        wrap(<FirebaseAppsPage />);

        expect(screen.getByText('…ab12')).toBeInTheDocument();
        expect(screen.queryByText(/private_key/i)).not.toBeInTheDocument();
        expect(screen.queryByText(/BEGIN PRIVATE KEY/i)).not.toBeInTheDocument();
        expect(screen.queryByText(/service_account/i)).not.toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /add app/i }));
        expect(await screen.findByText(/The key is stored encrypted and is never shown again/i)).toBeInTheDocument();
        expect(screen.getByPlaceholderText(/project_id/i)).toHaveValue('');
    });

    it('hides write buttons for a reader', () => {
        permissionChecker.hasPermission.mockImplementation((p: string) => p === 'admin.push.read');
        wrap(<FirebaseAppsPage />);

        expect(screen.queryByRole('button', { name: /add app/i })).not.toBeInTheDocument();
        expect(screen.getByText('…ab12')).toBeInTheDocument();
    });

    it('lists the app fields without any key material', () => {
        wrap(<FirebaseAppsPage />);
        expect(screen.getByText('ch.unibe.qa')).toBeInTheDocument();
        expect(screen.getByText('QA study')).toBeInTheDocument();
        expect(screen.getByText('qa-project')).toBeInTheDocument();
        expect(screen.getByText('…ab12')).toBeInTheDocument();
    });
});
