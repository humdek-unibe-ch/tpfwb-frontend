/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/

import { MantineThemeProvider } from '@mantine/core';
import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IFormListRow, IFormListState } from '../../../../../../shared';
import { theme } from '../../../../../../../theme';
import { renderWithProviders } from '../../../../../../test-utils/renderWithProviders';
import type { IDataViewStyle } from '../../../../../../types/common/styles.types';
import { normalizedOwnQuery } from '../../../../../../utils/form-list.utils';
import { FormListSsrProvider } from '../FormListSsrContext';
import FormListStyle from '../FormListStyle';

vi.mock('next/navigation', async () => {
    const react = await import('react');
    return {
        usePathname: () => '/news/7',
        useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
        useSearchParams: () => react.useMemo(() => new URLSearchParams(''), []),
    };
});

vi.mock('next/link', async () => {
    const react = await import('react');
    return {
        default: react.forwardRef<HTMLAnchorElement, { href: string; children?: React.ReactNode }>(function Link({ href, children, ...rest }, ref) {
            return <a ref={ref} href={href} {...rest}>{children}</a>;
        }),
    };
});

vi.mock('../../../../../../hooks/useUserData', () => ({ useAuthUser: () => ({ user: { id: '3f2b8c1e-9d4a-4b7e-8f21-0c6d5a4e3b00' } }) }));
const pageContent = vi.hoisted(() => ({
    id: 11,
    route_params: { record_id: '8e701b5d-4f92-40cd-be76-5b12af907d74' } as Record<string, string>,
}));
vi.mock('../../../../../../hooks/usePageContentValue', () => ({
    usePageContentValue: () => pageContent,
}));
vi.mock('../../../../contexts/LanguageContext', () => ({
    useLanguageContext: () => ({ currentLanguageId: 2, languages: [{ id: 2, locale: 'en' }, { id: 3, locale: 'de' }] }),
}));

const api = vi.hoisted(() => ({ getState: vi.fn() }));
vi.mock('../../../../../../api/frontend/form-list.api', () => ({
    FormListApi: {
        getState: api.getState,
        exportHref: () => '/api/lists/41/export',
        runQuickAction: vi.fn(),
        getHistory: vi.fn(),
        getVersion: vi.fn(),
        compare: vi.fn(),
        restore: vi.fn(),
        fileHref: () => '/files',
        versionFileHref: () => '/files/version',
    },
}));

vi.mock('../../BasicStyle', () => ({
    default: function FakeBasicStyle({ style }: { style: { id: number; content?: { content?: string }; text?: { content?: string }; children?: unknown[] } }) {
        return (
            <div data-testid={`section-${style.id}`}>
                {style.content?.content ?? style.text?.content}
            </div>
        );
    },
}));

function row(overrides: Partial<IFormListRow> = {}): IFormListRow {
    return {
        record_id: '8e701b5d-4f92-40cd-be76-5b12af907d74',
        entry_date: '2026-03-01 09:00:00',
        version: 1,
        values: { title: 'Opening day', city: 'Bern' },
        labels: {},
        is_own: false,
        can_update: false,
        can_delete: false,
        can_view_history: false,
        quick_actions: [],
        detail_url: null,
        sections: [
            { id: 101, style_name: 'text', css: '', css_mobile: '', content: { content: 'Article body' }, children: [] } as unknown as NonNullable<IFormListRow['sections']>[number],
        ],
        ...overrides,
    };
}

function oneRecordState(overrides: Partial<IFormListState> = {}): IFormListState {
    return {
        list: {
            section_id: 41,
            page_id: 11,
            key: 'list',
            style: 'data-view',
            layout: 'custom',
            view_mode: 'record',
            form_presentation: 'page',
            form_section_id: null,
            table_exists: true,
            labels: {
                empty: 'Nothing to show yet.',
                search: 'Search',
                not_found: 'This article is not available.',
                export: 'Export CSV',
            },
            row_css: '',
            has_template: true,
        },
        columns: [
            { field: 'title', label: 'Title', format: 'text', sortable: false, searchable: false },
            { field: 'city', label: 'City', format: 'text', sortable: false, searchable: false },
        ],
        controls: [],
        state: { page: 1, page_size: 1, q: null, sort: [], filters: {}, record: null, mode: null, query: {} },
        capabilities: { create: false, search: false, history: false, quick_actions: [], export: false, language_preview: false },
        rows: [row()],
        pagination: { page: 1, page_size: 1, total: 1, total_pages: 1 },
        selected: null,
        ...overrides,
    };
}

function dataViewStyle(): IDataViewStyle {
    return {
        id: 41,
        style_name: 'data-view',
        css: '',
        css_mobile: '',
        list_key: { content: 'list' },
        title: { content: 'News article' },
        label_not_found: { content: 'This article is not available.' },
        children: [],
    } as unknown as IDataViewStyle;
}

function renderOneRecord(seed: IFormListState, languageId = 2) {
    window.history.replaceState(null, '', '/news/7');
    return renderWithProviders(
        <MantineThemeProvider theme={theme}>
            <FormListSsrProvider value={{
                renderedAt: Date.now(),
                languageId,
                seeds: [{ sectionId: 41, query: normalizedOwnQuery('', 'list'), state: seed, error: null }],
            }}
            >
                <FormListStyle style={dataViewStyle()} />
            </FormListSsrProvider>
        </MantineThemeProvider>,
    );
}

describe('FormListStyle one record', () => {
    beforeEach(() => {
        api.getState.mockReset();
        api.getState.mockResolvedValue(oneRecordState());
        pageContent.route_params = { record_id: '8e701b5d-4f92-40cd-be76-5b12af907d74' };
    });

    it('draws only the record', () => {
        renderOneRecord(oneRecordState());

        expect(screen.getByTestId('form-list-one-record')).toBeInTheDocument();
        expect(screen.getByTestId('section-101')).toHaveTextContent('Article body');
        expect(screen.queryByTestId('form-list-toolbar')).not.toBeInTheDocument();
        expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'News article' })).not.toBeInTheDocument();
        expect(screen.queryByTestId('form-list-status')).not.toBeInTheDocument();
    });

    it('says when it is not there', () => {
        renderOneRecord(oneRecordState({
            rows: [],
            pagination: { page: 1, page_size: 1, total: 0, total_pages: 0 },
        }));

        expect(screen.getByRole('status')).toHaveTextContent('This article is not available.');
        expect(screen.queryByTestId('form-list-toolbar')).not.toBeInTheDocument();
        expect(screen.queryByTestId('form-list-custom')).not.toBeInTheDocument();
    });

    it('says when the address names a missing public id', () => {
        pageContent.route_params = { record_id: '00000000-0000-4000-8000-000000000001' };
        window.history.replaceState(null, '', '/news/00000000-0000-4000-8000-000000000001');
        renderWithProviders(
            <MantineThemeProvider theme={theme}>
                <FormListSsrProvider value={{
                    renderedAt: Date.now(),
                    languageId: 2,
                    seeds: [{
                        sectionId: 41,
                        query: normalizedOwnQuery('', 'list'),
                        state: null,
                        error: { status: 404, message: 'Record not found', reason: null, parameter: null },
                    }],
                }}
                >
                    <FormListStyle style={dataViewStyle()} />
                </FormListSsrProvider>
            </MantineThemeProvider>,
        );

        expect(screen.getByRole('status')).toHaveTextContent('This article is not available.');
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /whole list/i })).not.toBeInTheDocument();
    });

    it('reads the state again when the server rendered it in another language than the account has', async () => {
        const missing = { rows: [], pagination: { page: 1, page_size: 1, total: 0, total_pages: 0 } };
        const german = oneRecordState(missing);
        german.list = { ...german.list, labels: { ...german.list.labels, not_found: 'Dieser Beitrag ist nicht verfügbar.' } };
        api.getState.mockResolvedValue(oneRecordState(missing));
        renderOneRecord(german, 3);

        expect(await screen.findByText('This article is not available.')).toBeInTheDocument();
        expect(api.getState.mock.calls[0]?.[1]).toMatchObject({ languageId: 2 });
        expect(screen.queryByText('Dieser Beitrag ist nicht verfügbar.')).not.toBeInTheDocument();
    });

    it('shows the columns when no layout is built', () => {
        const seed = oneRecordState({
            list: { ...oneRecordState().list, has_template: false },
            rows: [row({ sections: [] })],
        });
        renderOneRecord(seed);

        const view = screen.getByTestId('form-list-record-view');
        expect(within(view).getByText('Title')).toBeInTheDocument();
        expect(within(view).getByText('Opening day')).toBeInTheDocument();
        expect(within(view).getByText('City')).toBeInTheDocument();
        expect(within(view).getByText('Bern')).toBeInTheDocument();
        expect(screen.queryByTestId('form-list-custom')).not.toBeInTheDocument();
        expect(screen.queryByTestId('form-list-empty')).not.toBeInTheDocument();
    });
});
