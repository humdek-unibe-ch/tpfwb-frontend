/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { MantineProvider } from '@mantine/core';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type {
    IFormListHistoryData,
    IFormListRestorePreview,
    IFormListRevision,
    IFormListVersionData,
} from '../../../../../../shared';

const hoisted = vi.hoisted(() => ({
    history: { data: undefined as unknown },
    version: { data: undefined as unknown },
    preview: { data: undefined as unknown },
}));

vi.mock('../../../../../../hooks/useFormList', async () => {
    const React = await import('react');
    return {
        useFormListHistory: () => ({ data: hoisted.history.data, isLoading: false, error: null }),
        useFormListVersion: (_target: unknown, version: number | null) => ({
            data: version !== null ? hoisted.version.data : undefined,
            isLoading: false,
            error: null,
        }),
        useFormListCompare: () => ({ data: undefined, isLoading: false, error: null }),
        useFormListRestoreMutation: () => {
            const [data, setData] = React.useState<unknown>(undefined);
            return {
                mutate: () => {
                    setData(hoisted.preview.data);
                },
                mutateAsync: vi.fn(),
                isPending: false,
                data,
                error: null,
            };
        },
    };
});
vi.mock('../../../../contexts/PreviewModeContext', () => ({
    usePreviewMode: () => ({ isPreviewMode: false }),
}));

import { FormListHistory } from '../FormListHistory';

function revision(version: number): IFormListRevision {
    return {
        version,
        created_at: '2026-11-27T10:00:00+00:00',
        operation: version === 1 ? 'create' : 'update',
        source: 'form',
        actor_kind: 'user',
        actor: { name: 'Ada', is_self: false },
        impersonated_by: null,
        restored_from_version: null,
        changed_fields: 1,
        is_checkpoint: false,
        content_ref: null,
    };
}

const history: IFormListHistoryData = {
    items: [revision(2), revision(1)],
    total: 2,
    page: 1,
    page_size: 20,
    current_version: 2,
};

describe('FormListHistory labels (C5)', () => {
    it('draws the option labels of a version and keeps the codes off the page', async () => {
        const version: IFormListVersionData = {
            revision: {
                revision: revision(2),
                changes: [
                    {
                        field_key: 'section_status',
                        field_label: 'Status',
                        language_id: 1,
                        kind: 'value',
                        change: 'changed',
                        before: 'notice',
                        before_label: 'Hinweis',
                        after: 'event',
                        after_label: 'Anlass',
                        truncated: false,
                    },
                ],
            },
            state: {
                version: 2,
                current_version: 2,
                fields: [
                    {
                        field_key: 'section_status',
                        field_label: 'Status',
                        language_id: 1,
                        kind: 'value',
                        value: 'event',
                        value_label: 'Anlass',
                        files: [],
                    },
                ],
            },
        };
        hoisted.history.data = history;
        hoisted.version.data = version;
        hoisted.preview.data = undefined;

        render(
            <MantineProvider>
                <FormListHistory pageId={11} sectionId={22} recordId="3f2b8c1e-9d4a-4b7e-8f21-0c6d5a4e3b19" canRestore={false} onRestored={vi.fn()} />
            </MantineProvider>,
        );

        await userEvent.click(screen.getByRole('button', { name: 'Details of version 2' }));

        const panel = await screen.findByTestId('form-list-history-version');
        expect(within(panel).getByText(/Hinweis/)).toBeInTheDocument();
        expect(within(panel).getAllByText(/Anlass/).length).toBeGreaterThan(0);
        expect(panel).not.toHaveTextContent('notice');
        expect(panel).not.toHaveTextContent('event');
    });

    it('draws the option label of a restore preview and keeps the code off the page', async () => {
        const preview: IFormListRestorePreview = {
            dry_run: true,
            restorable: true,
            record_id: '3f2b8c1e-9d4a-4b7e-8f21-0c6d5a4e3b19',
            from_version: 1,
            current_version: 2,
            changes: [
                {
                    field_key: 'section_status',
                    field_label: 'Status',
                    language_id: 1,
                    action: 'set',
                    kind: 'value',
                    before: 'event',
                    after: 'notice',
                    after_label: 'Hinweis',
                },
            ],
            blockers: [],
        };
        hoisted.history.data = history;
        hoisted.version.data = undefined;
        hoisted.preview.data = preview;

        render(
            <MantineProvider>
                <FormListHistory pageId={11} sectionId={22} recordId="3f2b8c1e-9d4a-4b7e-8f21-0c6d5a4e3b19" canRestore onRestored={vi.fn()} />
            </MantineProvider>,
        );

        await userEvent.click(screen.getByRole('button', { name: 'Restore this version: version 1' }));

        const changes = await screen.findByTestId('form-list-restore-changes');
        expect(changes).toHaveTextContent('Hinweis');
        expect(changes).not.toHaveTextContent('notice');
    });
});
