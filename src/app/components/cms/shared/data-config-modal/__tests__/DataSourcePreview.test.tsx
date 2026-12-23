/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { IQueryPreviewData, IQueryPreviewRequest } from '@tpfwb/shared';
import type { IDataColumnOption } from '../DataFilterBuilder';
import type { IDataSource } from '../DataConfigModal';
import { DataSourcePreview } from '../DataSourcePreview';

const preview = vi.hoisted(() => ({
    isFetching: false,
    data: undefined as IQueryPreviewData | undefined,
    calls: [] as Array<IQueryPreviewRequest | null>,
}));

vi.mock('../../../../../../hooks/useQueryPreview', () => ({
    useQueryPreview: (payload: IQueryPreviewRequest | null) => {
        preview.calls.push(payload);
        return { isFetching: preview.isFetching, data: preview.data };
    },
}));

const COLUMNS: IDataColumnOption[] = [
    { value: 'entry_date', label: 'Entry date', type: 'datetime' },
    { value: 'title', label: 'Title', type: 'text' },
];

const SOURCE: IDataSource = {
    scope: 'news',
    table: 'qa_contacts',
    retrieve: 'all',
    current_user: false,
    all_fields: true,
    filter: null,
    fields: [],
    map_fields: [],
    limit: 100,
    sort: [{ column: 'entry_date', direction: 'desc' }],
};

function previewData(partial: Partial<IQueryPreviewData>): IQueryPreviewData {
    return {
        data_table: { id: 31, name: 'qa_contacts', displayName: 'Contacts' },
        columns: [],
        route_params: {},
        route_requirements: {},
        raw_filter: '',
        prepared_filter: '',
        selected_columns: '',
        own_entries_only: false,
        language_id: 1,
        timezone_code: 'UTC',
        errors: [],
        warnings: [],
        stored_procedure: { name: '', call: '', parameters: {} },
        sql_shape: '',
        rows: null,
        ...partial,
    };
}

describe('DataSourcePreview', () => {
    beforeEach(() => {
        preview.isFetching = false;
        preview.data = undefined;
        preview.calls = [];
    });

    it('draws the rows the server read', async () => {
        preview.data = previewData({
            rows: [
                { record_id: '2', entry_date: '2026-01-02 10:00:00', title: 'B' },
                { record_id: '1', entry_date: '2026-01-01 10:00:00', title: 'A' },
            ],
        });
        renderWithProviders(<DataSourcePreview tableId={31} dataSource={SOURCE} columns={COLUMNS} />);

        expect(await screen.findByText('First 2 records the page would show')).toBeInTheDocument();
        const rows = screen.getAllByRole('row');
        const body = rows.slice(1).map((row) => row.textContent ?? '');
        expect(body[0]).toContain('B');
        expect(body[1]).toContain('A');
        expect(screen.queryByText(/\{"mode"/)).not.toBeInTheDocument();
    });

    it('a route value is asked for and sent', async () => {
        const user = userEvent.setup();
        preview.data = previewData({ rows: [] });
        renderWithProviders(
            <DataSourcePreview
                tableId={31}
                dataSource={{
                    ...SOURCE,
                    filter: { mode: 'and', children: [{ column: 'event_date', operator: 'gte', value: '{{route.from}}' }] },
                }}
                columns={COLUMNS}
            />,
        );

        await user.type(screen.getByLabelText('Sample value for {{route.from}}'), '2026-01-10');

        await waitFor(() => {
            const last = preview.calls.at(-1);
            expect(last?.route_params).toEqual({ from: '2026-01-10' });
        });
    });

    it('nothing matches', async () => {
        preview.data = previewData({ rows: [] });
        renderWithProviders(<DataSourcePreview tableId={31} dataSource={SOURCE} columns={COLUMNS} />);
        expect(await screen.findByText('No record matches.')).toBeInTheDocument();
    });

    it('a value is missing', async () => {
        preview.data = previewData({
            rows: null,
            warnings: ['Route token {{route.from}} has no sample value in this preview.'],
        });
        renderWithProviders(<DataSourcePreview tableId={31} dataSource={SOURCE} columns={COLUMNS} />);
        expect(await screen.findByText('Route token {{route.from}} has no sample value in this preview.')).toBeInTheDocument();
        expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });
});
