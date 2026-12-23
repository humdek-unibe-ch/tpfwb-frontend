/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../../../../test-utils/renderWithProviders';
import { DataConfigModal, type IDataSource } from './DataConfigModal';

vi.mock('../../../../../hooks/useData', () => ({
    useDataTables: () => ({
        data: {
            dataTables: [
                { id: 31, name: 'qa_contacts', displayName: 'Contacts', locked: false, created: '2026-01-01' },
            ],
        },
        isLoading: false,
    }),
    useTableColumns: () => ({
        data: {
            columns: [
                { id: 1, fieldKey: 'status', displayName: 'Status', locked: false, isFile: false, valueType: 'text' },
                { id: 2, fieldKey: 'event_date', displayName: 'Event date', locked: false, isFile: false, valueType: 'date' },
                { id: null, fieldKey: 'entry_date', displayName: 'Entry date', locked: false, standard: true, isFile: false, valueType: 'datetime' },
            ],
        },
        isLoading: false,
    }),
}));

vi.mock('../../../../../hooks/useQueryPreview', () => ({
    useQueryPreview: () => ({ isFetching: false, data: undefined }),
}));

vi.mock('../field-components/TextInputWithMentions', () => ({
    TextInputWithMentions: ({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder?: string }) => (
        <input value={value} placeholder={placeholder} onChange={(event) => onChange(event.currentTarget.value)} />
    ),
}));

const FILLED: IDataSource = {
    scope: 'news',
    table: 'qa_contacts',
    retrieve: 'first',
    current_user: true,
    all_fields: true,
    filter: null,
    fields: [],
    map_fields: [],
};

function renderModal(onSave: (dataConfig: IDataSource[]) => void | Promise<void>, source: IDataSource = FILLED) {
    return renderWithProviders(
        <DataConfigModal
            opened
            onClose={() => undefined}
            onSave={onSave}
            initialValue={JSON.stringify([source])}
            dataVariables={{ 'route.from': 'From date' }}
        />,
    );
}

describe('DataSourceForm', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        Element.prototype.scrollIntoView = vi.fn();
    });

    it('saves a group', async () => {
        const user = userEvent.setup();
        const onSave = vi.fn();
        renderModal(onSave);

        await user.click(screen.getByRole('button', { name: 'Condition' }));
        const value = await screen.findByPlaceholderText('Value or {{variable}}');
        await user.type(value, 'published');
        await user.click(screen.getByRole('button', { name: 'Save Configuration' }));

        await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
        const saved = onSave.mock.calls[0][0][0] as IDataSource;
        expect(saved.scope).toBe('news');
        expect(saved.table).toBe('qa_contacts');
        expect(saved.filter).toEqual({
            mode: 'and',
            children: [{ column: 'status', operator: 'eq', value: 'published' }],
        });
    });

    it('keeps a typed limit', async () => {
        const user = userEvent.setup();
        const onSave = vi.fn();
        renderModal(onSave, {
            ...FILLED,
            retrieve: 'all',
            limit: 100,
            sort: [{ column: 'entry_date', direction: 'desc' }],
        });

        const limit = screen.getByLabelText(/Limit/);
        await user.clear(limit);
        await user.type(limit, '20');
        await user.tab();
        await user.click(screen.getByRole('button', { name: 'Save Configuration' }));

        await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
        const saved = onSave.mock.calls[0][0][0] as IDataSource;
        expect(saved.limit).toBe(20);
    });

    it('limit required for all', async () => {
        const user = userEvent.setup();
        const onSave = vi.fn();
        renderModal(onSave, {
            ...FILLED,
            retrieve: 'all',
            limit: 20,
            sort: [{ column: 'entry_date', direction: 'desc' }],
        });

        const limit = screen.getByLabelText(/Limit/);
        await user.clear(limit);
        await user.click(screen.getByRole('button', { name: 'Save Configuration' }));

        expect(await screen.findByText('A complete read needs a limit from 1 to 1000.')).toBeInTheDocument();
        expect(onSave).not.toHaveBeenCalled();
    });

    it('sort required for all', async () => {
        const user = userEvent.setup();
        const onSave = vi.fn();
        renderModal(onSave, {
            ...FILLED,
            retrieve: 'all',
            limit: 20,
            sort: [{ column: 'entry_date', direction: 'desc' }],
        });

        await user.click(screen.getByRole('button', { name: 'Remove sort 1' }));
        await user.click(screen.getByRole('button', { name: 'Save Configuration' }));

        expect(await screen.findByText('A complete read needs at least one sort.')).toBeInTheDocument();
        expect(onSave).not.toHaveBeenCalled();
    });

    it('shows server error at [0].limit', async () => {
        const user = userEvent.setup();
        const onSave = vi.fn().mockRejectedValue({
            response: {
                data: {
                    message: 'The data_config of this section cannot be read.',
                    error: 'data_config_limit_required',
                    meta: { path: '[0].limit' },
                },
            },
        });
        renderModal(onSave, {
            ...FILLED,
            retrieve: 'all',
            limit: 20,
            sort: [{ column: 'entry_date', direction: 'desc' }],
        });

        await user.click(screen.getByRole('button', { name: 'Save Configuration' }));

        expect(await screen.findByText('The data_config of this section cannot be read.')).toBeInTheDocument();
        const limit = screen.getByLabelText(/Limit/);
        expect(limit).toHaveAttribute('aria-invalid', 'true');
    });

    it('no SQL editor present', () => {
        renderModal(vi.fn());
        expect(screen.queryByRole('code')).not.toBeInTheDocument();
        expect(document.querySelector('.monaco-editor')).toBeNull();
        expect(screen.queryByText(/Filter \(SQL/i)).not.toBeInTheDocument();
    });

    it('a date column compares', async () => {
        const user = userEvent.setup();
        renderModal(vi.fn());

        await user.click(screen.getByRole('button', { name: 'Condition' }));
        await user.click(screen.getByRole('combobox', { name: 'Filter, condition 1: field' }));
        await user.click(await screen.findByRole('option', { name: /Event date \(event_date\)/, hidden: true }));
        await user.click(screen.getByRole('combobox', { name: 'Filter, condition 1: operator' }));

        expect(await screen.findByRole('option', { name: 'is at least', hidden: true })).toBeInTheDocument();
        expect(screen.getByRole('option', { name: 'is at most', hidden: true })).toBeInTheDocument();
        expect(screen.getByRole('option', { name: 'is between', hidden: true })).toBeInTheDocument();
        expect(screen.queryByRole('option', { name: 'contains', hidden: true })).not.toBeInTheDocument();

        await user.keyboard('{Escape}');
        await user.click(screen.getByRole('combobox', { name: 'Filter, condition 1: field' }));
        await user.click(await screen.findByRole('option', { name: /Status \(status\)/, hidden: true }));
        await user.click(screen.getByRole('combobox', { name: 'Filter, condition 1: operator' }));

        expect(await screen.findByRole('option', { name: 'contains', hidden: true })).toBeInTheDocument();
        expect(screen.queryByRole('option', { name: 'is at least', hidden: true })).not.toBeInTheDocument();
    });
});
